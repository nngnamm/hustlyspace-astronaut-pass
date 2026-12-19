"""End-to-end live verification across 3 real PDF modes against Gemini and live link checks."""

from __future__ import annotations

import argparse
import asyncio
import sys
import tempfile
from pathlib import Path
from typing import Any

import pymupdf as fitz
from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import Settings  # noqa: E402
from app.db.database import Database  # noqa: E402
from app.services.cv_extractor import extract_cv_profile  # noqa: E402
from app.services.link_verifier import verify_trust_signals  # noqa: E402
from app.services.pdf_processor import process_pdf  # noqa: E402

VIETNAMESE_ACCENT_CHARS = set(
    "àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    "ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ"
)

UNICODE_FONT_CANDIDATES = (
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"),
    Path("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
    Path("/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"),
)


def _find_unicode_ttf() -> Path | None:
    for candidate in UNICODE_FONT_CANDIDATES:
        if candidate.is_file():
            return candidate
    return None


def _has_accented_vietnamese(text: str) -> bool:
    return any(ch in VIETNAMESE_ACCENT_CHARS for ch in text)


def build_two_column_multidisciplinary_vn_cv() -> bytes:
    """Build a 2-column Vietnamese Canva-style CV with real + fake GitHub links and Dev+BA exp."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    ttf_path = _find_unicode_ttf()

    if ttf_path is not None:
        font_name = "vn_unicode"
        page.insert_font(fontname=font_name, fontfile=str(ttf_path))

        page.insert_textbox(
            fitz.Rect(40, 28, 555, 78),
            "NGUYỄN HOÀNG MINH — FULL-STACK DEV & PRODUCT BA",
            fontsize=15,
            fontname=font_name,
        )
        page.insert_textbox(
            fitz.Rect(40, 100, 265, 440),
            (
                "THÔNG TIN LIÊN HỆ\n"
                "Email: minh.nguyen@hust.edu.vn\n"
                "Personal: anhtt200406@gmail.com\n"
                "SĐT: 0912345678\n"
                "github.com/torvalds\n"
                "https://github.com/hustly-nonexistent-user-999999\n\n"
                "KỸ NĂNG CHÍNH\n"
                "- Backend API: Python, FastAPI, Docker, PostgreSQL\n"
                "- Frontend Web: React, TypeScript, Tailwind CSS\n"
                "- Data & SQL: SQL, PowerBI, Pandas phân tích dữ liệu\n"
                "- Business Analysis: Product Roadmap, Financial Modeling, Pitch Deck"
            ),
            fontsize=8.2,
            fontname=font_name,
        )
        page.insert_textbox(
            fitz.Rect(300, 100, 555, 480),
            (
                "KINH NGHIỆM & DỰ ÁN NỔI BẬT\n"
                "1. Thực tập sinh Backend Engineer tại FinTech VN (2025)\n"
                "- Xây dựng hệ thống REST API FastAPI và Docker phục vụ 20.000 người dùng.\n"
                "- Viết truy vấn SQL tối ưu báo cáo doanh thu và KPI tăng trưởng.\n\n"
                "2. Đội trưởng Giải Nhất HACK@HUSTLY AI Sprint (2025)\n"
                "- Dẫn dắt nhóm 4 thành viên theo quy trình Agile/Scrum và xây dựng Product "
                "Roadmap.\n"
                "- Trực tiếp thiết kế mô hình doanh thu SaaS, thuyết trình Pitch Deck trước ban "
                "giám khảo và thiết kế wireframe Figma."
            ),
            fontsize=9.5,
            fontname=font_name,
        )
    else:
        page.insert_htmlbox(
            fitz.Rect(40, 28, 555, 78),
            (
                "<p style='font-family: sans-serif; font-size: 15px; font-weight: bold;'>"
                "NGUYỄN HOÀNG MINH — FULL-STACK DEV &amp; PRODUCT BA</p>"
            ),
        )
        page.insert_htmlbox(
            fitz.Rect(40, 100, 250, 420),
            (
                "<div style='font-family: sans-serif; font-size: 9.5px;'>"
                "<p>Email: minh.nguyen@hust.edu.vn | anhtt200406@gmail.com | SĐT: 0912345678</p>"
                "<p>github.com/torvalds</p>"
                "<p>https://github.com/hustly-nonexistent-user-999999</p>"
                "<p>Python, FastAPI, React, Docker, SQL, Business Analysis, Figma</p>"
                "</div>"
            ),
        )
        page.insert_htmlbox(
            fitz.Rect(300, 100, 555, 480),
            (
                "<div style='font-family: sans-serif; font-size: 9.5px;'>"
                "<p>Thực tập sinh Backend FastAPI &amp; Docker phục vụ 20.000 người dùng.</p>"
                "<p>Giải Nhất HACK@HUSTLY: xây dựng Product Roadmap, Pitch Deck, Agile.</p>"
                "</div>"
            ),
        )

    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def build_scanned_image_only_cv_pdf() -> bytes:
    """Render CV text to a JPEG image and embed ONLY the image on a blank PDF (0 text layer)."""
    source_doc = fitz.open()
    src_page = source_doc.new_page(width=595, height=842)
    src_page.insert_htmlbox(
        fitz.Rect(45, 45, 550, 760),
        (
            "<div style='font-family: sans-serif; font-size: 13px; line-height: 1.5;'>"
            "<h2>LÊ KHÁNH LINH — DATA SCIENTIST &amp; AI ENGINEER</h2>"
            "<p>Email: linh.lk@uet.vnu.edu.vn | Đại học Công nghệ - ĐHQGHN</p>"
            "<h3>Kinh nghiệm dự án &amp; Cuộc thi</h3>"
            "<ul>"
            "<li>Giải Nhì FinTech Datathon 2025: xây dựng mô hình Machine Learning XGBoost "
            "chấm điểm tín dụng đạt AUC 0.91 bằng Python và Scikit-learn.</li>"
            "<li>Dự án cá nhân NLP/LLM: triển khai chatbot RAG tra cứu tài liệu bằng Gemini API "
            "và đóng gói REST API bằng FastAPI + Docker.</li>"
            "<li>Phân tích dữ liệu khách hàng bằng SQL và PowerBI cho dự án nghiên cứu thị trường."
            "</li>"
            "</ul>"
            "</div>"
        ),
    )
    jpeg_bytes = src_page.get_pixmap(dpi=150).tobytes("jpeg")
    source_doc.close()

    scanned_doc = fitz.open()
    target_page = scanned_doc.new_page(width=595, height=842)
    target_page.insert_image(target_page.rect, stream=jpeg_bytes)
    scanned_bytes = scanned_doc.tobytes()
    scanned_doc.close()
    return scanned_bytes


def _run_case(
    label: str,
    pdf_bytes: bytes,
    settings: Settings,
    db: Database,
    skip_link_check: bool,
) -> dict[str, Any]:
    processed = process_pdf(pdf_bytes, max_pdf_bytes=settings.max_pdf_bytes)
    link_outcome = asyncio.run(
        verify_trust_signals(
            detected_links=processed.detected_links,
            detected_emails=processed.detected_emails,
            skip_live_check=skip_link_check,
            timeout_sec=settings.link_verify_timeout_sec,
        )
    )
    extracted = extract_cv_profile(
        processed_pdf=processed,
        db=db,
        settings=settings,
        use_cache=False,
    )
    axes_covered = sorted({skill.axis for skill in extracted.skills})
    verified_summary = ", ".join(
        f"{v.platform}:{v.status}(+{v.points_awarded})" for v in link_outcome.link_verifications
    )
    torvalds_status = next(
        (v.status for v in link_outcome.link_verifications if v.url == "https://github.com/torvalds"),
        None,
    )
    return {
        "case": label,
        "mode": extracted.telemetry.execution_mode,
        "vn_accented": _has_accented_vietnamese(extracted.summary_headline),
        "skills_axes": f"{len(extracted.skills)} skills ({'/'.join(axes_covered) or 'none'})",
        "verified_links": verified_summary or "none",
        "trust": link_outcome.trust_signals.base_trust_score,
        "tokens": extracted.telemetry.total_tokens,
        "latency_ms": extracted.telemetry.latency_ms,
        "headline": extracted.summary_headline,
        "warnings": [*extracted.ambiguities, *link_outcome.ambiguities],
        "zero_gmail_leak": "@gmail.com" not in processed.sanitized_text,
        "bare_torvalds_normalized": "https://github.com/torvalds" in processed.detected_links,
        "bare_torvalds_status": torvalds_status,
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run live Gemini smoke tests across 3 real PDF modes."
    )
    parser.add_argument(
        "--skip-link-check",
        action="store_true",
        help="Skip live HTTP verification of extracted links.",
    )
    return parser.parse_args()


def main() -> int:
    load_dotenv(BACKEND_ROOT / ".env")
    args = parse_args()
    settings = Settings()

    print(
        f"Running smoke_all_modes.py with model={settings.gemini_model}, "
        f"ai_configured={settings.ai_configured}"
    )

    cases: list[tuple[str, bytes]] = []
    sample_resume = Path("/tmp/sample_resume.pdf")
    if sample_resume.is_file():
        cases.append(("1. /tmp/sample_resume.pdf", sample_resume.read_bytes()))
    else:
        print("[INFO] /tmp/sample_resume.pdf not found; skipping case 1.")

    cases.append(("2. 2-Col VN Dev+BA CV", build_two_column_multidisciplinary_vn_cv()))
    cases.append(("3. Scanned Image-Only CV", build_scanned_image_only_cv_pdf()))

    rows: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory() as tmp_dir:
        db = Database(str(Path(tmp_dir) / "smoke_all_modes.db"))
        db.init_db()
        for label, pdf_bytes in cases:
            rows.append(
                _run_case(
                    label=label,
                    pdf_bytes=pdf_bytes,
                    settings=settings,
                    db=db,
                    skip_link_check=args.skip_link_check,
                )
            )

    headers = [
        ("Case", "case", 26),
        ("Mode", "mode", 15),
        ("VN Accents", "vn_accented", 10),
        ("Skills / Axes", "skills_axes", 28),
        ("Trust", "trust", 6),
        ("Tokens", "tokens", 7),
        ("Latency(ms)", "latency_ms", 11),
    ]
    header_line = " | ".join(title.ljust(width) for title, _, width in headers)
    sep_line = "-+-".join("-" * width for _, _, width in headers)
    print("\n" + header_line)
    print(sep_line)
    for row in rows:
        print(" | ".join(str(row[key]).ljust(width)[:width] for _, key, width in headers))

    print("\n=== Detailed Link Verification & Vietnamese Headlines ===")
    for row in rows:
        print(f"\n[{row['case']}] ({row['mode']})")
        print(f"  Headline : {row['headline']}")
        print(f"  Links    : {row['verified_links']}")
        print(f"  PII Check: zero_gmail_leak={row['zero_gmail_leak']}")
        if row["bare_torvalds_normalized"]:
            print(
                "  Bare Link: github.com/torvalds -> https://github.com/torvalds "
                f"({row['bare_torvalds_status']})"
            )
        if row["warnings"]:
            for warning in row["warnings"]:
                print(f"  Warning  : {warning}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
