"""CLI smoke test for running a real PDF against live Gemini and live link verification."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import tempfile
from pathlib import Path

from dotenv import load_dotenv

# Ensure backend root is importable when invoked as `uv run python scripts/smoke_live_gemini.py`
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import Settings  # noqa: E402
from app.db.database import Database  # noqa: E402
from app.services.cv_extractor import extract_cv_profile  # noqa: E402
from app.services.link_verifier import verify_trust_signals  # noqa: E402
from app.services.pdf_processor import PDFValidationError, process_pdf  # noqa: E402


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Test a real PDF CV against live Gemini structured extraction."
    )
    parser.add_argument("pdf_path", type=Path, help="Path to the PDF CV file.")
    parser.add_argument(
        "--no-cache",
        action="store_true",
        help="Bypass SHA-256 SQLite cache to force a fresh live Gemini call.",
    )
    return parser.parse_args()


def main() -> int:
    load_dotenv(BACKEND_ROOT / ".env")
    args = parse_args()

    pdf_path: Path = args.pdf_path.expanduser().resolve()
    if not pdf_path.is_file():
        print(f"[ERROR] PDF file not found: {pdf_path}", file=sys.stderr)
        return 1

    settings = Settings()
    if not settings.ai_configured:
        print(
            "[WARN] GEMINI_API_KEY is not set in environment/.env — extractor will run in "
            "deterministic rule_fallback mode."
        )

    pdf_bytes = pdf_path.read_bytes()
    try:
        processed = process_pdf(pdf_bytes, max_pdf_bytes=settings.max_pdf_bytes)
    except PDFValidationError as exc:
        print(f"[ERROR] PDF validation failed ({exc.status_code}): {exc}", file=sys.stderr)
        return 1

    link_outcome = asyncio.run(
        verify_trust_signals(
            detected_links=processed.detected_links,
            detected_emails=processed.detected_emails,
            skip_live_check=settings.skip_live_link_check,
            timeout_sec=settings.link_verify_timeout_sec,
        )
    )

    print("=== 1. PDF Preprocessing & Live Link Verification ===")
    print(f"File SHA-256         : {processed.file_hash}")
    print(f"Pages (inspected)    : {processed.extracted_pages}/{processed.page_count}")
    print(f"Scanned PDF?         : {processed.is_scanned_pdf}")
    print(f"Sanitized chars      : {len(processed.sanitized_text)}")
    print(f"Detected links       : {processed.detected_links}")
    print(f"Verified Trust Score : {link_outcome.trust_signals.base_trust_score}/100")
    for item in link_outcome.link_verifications:
        print(
            f"  - [{item.platform}] {item.url} -> {item.status} "
            f"(HTTP {item.http_status}, +{item.points_awarded} pts)"
        )

    with tempfile.TemporaryDirectory() as tmp_dir:
        db_path = (
            str(Path(tmp_dir) / "smoke.db")
            if args.no_cache
            else settings.database_path
        )
        db = Database(db_path)
        db.init_db()
        result = extract_cv_profile(
            processed_pdf=processed,
            db=db,
            settings=settings,
            use_cache=not args.no_cache,
        )

    all_ambiguities = [*result.ambiguities, *link_outcome.ambiguities]
    print("\n=== 2. Extracted Astronaut Profile ===")
    print(f"Display Name     : {result.display_name}")
    print(f"Primary Role     : {result.primary_role} (secondary: {result.secondary_roles})")
    print(f"Experience Level : {result.experience_level}")
    print(f"Summary Headline : {result.summary_headline}")
    print(f"Radar Scores     : {json.dumps(result.radar_scores, ensure_ascii=False)}")
    print("Skills:")
    for skill in result.skills:
        print(
            f"  - [{skill.axis}] {skill.skill_key} (tier {skill.evidence_tier} / "
            f"{skill.radar_score}): \"{skill.evidence_quote}\""
        )
    if all_ambiguities:
        print("Ambiguities:")
        for note in all_ambiguities:
            print(f"  * {note}")

    print("\n=== 3. Usage Telemetry ===")
    print(json.dumps(result.telemetry.model_dump(), indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
