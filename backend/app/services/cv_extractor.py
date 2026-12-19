"""Hybrid single-shot Gemini structured CV extractor with SHA-256 cache and rule fallback."""

from __future__ import annotations

import re
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from google import genai
from google.genai import types

from app.core.config import Settings
from app.core.logging import get_logger
from app.db.database import Database
from app.schemas.models import (
    ALL_ROLES,
    EVIDENCE_TIER_LABELS,
    EVIDENCE_TIER_SCORES,
    ExecutionMode,
    ExperienceLevel,
    GeminiCVPayload,
    RoleType,
    SkillEvidence,
    UsageTelemetry,
)
from app.services.pdf_processor import ProcessedPDF

logger = get_logger(__name__)

CANONICAL_SKILLS: dict[str, tuple[RoleType, str]] = {
    # Dev
    "frontend_web": ("Dev", "Frontend Web Development"),
    "backend_api": ("Dev", "Backend & API Engineering"),
    "mobile_app": ("Dev", "Mobile App Development"),
    "devops_cloud": ("Dev", "DevOps & Cloud Infrastructure"),
    "system_architecture": ("Dev", "System Architecture"),
    "embedded_iot": ("Dev", "Embedded Systems & IoT"),
    # Data
    "data_analytics": ("Data", "Data Analytics & Visualization"),
    "machine_learning": ("Data", "Machine Learning"),
    "deep_learning_cv": ("Data", "Deep Learning & Computer Vision"),
    "nlp_llm": ("Data", "NLP & LLM Engineering"),
    "data_engineering": ("Data", "Data Engineering & Pipelines"),
    "sql_bi": ("Data", "SQL & Business Intelligence"),
    # BA
    "business_analysis": ("BA", "Business Analysis"),
    "market_research": ("BA", "Market & Competitor Research"),
    "financial_modeling": ("BA", "Financial Modeling"),
    "product_strategy": ("BA", "Product Strategy & Roadmapping"),
    "pitching_storytelling": ("BA", "Pitching & Business Storytelling"),
    "project_management": ("BA", "Project Management & Agile"),
    # Design
    "ui_ux_design": ("Design", "UI/UX Design"),
    "prototyping_figma": ("Design", "Figma & Interactive Prototyping"),
    "graphic_branding": ("Design", "Graphic & Brand Design"),
    "user_research": ("Design", "User Research & Usability Testing"),
    "motion_video": ("Design", "Motion & Video Editing"),
}

CANONICAL_TAXONOMY_TEXT = "\n".join(
    f"- {key} ({axis}): {label}" for key, (axis, label) in CANONICAL_SKILLS.items()
)

CV_CACHE_VERSION = "v2"


def cv_cache_key(file_hash: str) -> str:
    """Versioned SQLite cache key so prompt fixes invalidate stale extractions."""
    return f"{CV_CACHE_VERSION}:{file_hash}"


def _today_date_instruction() -> str:
    """Ground the model in today's real UTC date to prevent future-date hallucinations."""
    today = datetime.now(UTC).date().isoformat()
    return (
        f"Today's date is {today}. Dates on or before today are in the PAST, NOT the future. "
        "Never flag 2025 or 2026 experiences as future dates unless they are strictly after today."
    )


SYSTEM_PROMPT = (
    "You are a rigorous bilingual (Vietnamese & English) technical and business CV analyst "
    "for Hustlyspace (student competition team matching platform).\n\n"
    "STRICT RULES:\n"
    "1. Support Vietnamese and English CVs seamlessly. Write `summary_headline` "
    "(1 concise Vietnamese sentence) and ALL `ambiguities` in natural, properly accented "
    "Vietnamese (tiếng Việt có dấu đầy đủ — NEVER output unaccented ASCII Vietnamese).\n"
    "2. Evaluate ALL 4 axes (`Dev`, `Data`, `BA`, `Design`) carefully instead of "
    "tunnel-visioning on a single axis. Extract 4 to 8 skills (when textual evidence exists) "
    "across ALL axes backed by real CV evidence — for example, if a Developer also led teams, "
    "defined product/business requirements, built SQL/data pipelines, or designed wireframes, "
    "capture those secondary-axis skills accurately alongside their primary axis.\n"
    "3. ONLY pick `skill_key` from the closed canonical taxonomy below (deduplicated, max 8):\n"
    f"{CANONICAL_TAXONOMY_TEXT}\n"
    "4. Grade `evidence_tier` strictly based on CV evidence:\n"
    "   - 1 = Mentioned in skill list or coursework only\n"
    "   - 2 = Academic or personal project\n"
    "   - 3 = Hackathon, student competition, or deployed production/public app\n"
    "   - 4 = Internship, industry work experience, or competition award/prize\n"
    "5. For every skill, copy a SHORT verbatim `evidence_quote` (<= 20 words, <= 160 chars) "
    "directly from the CV text/image. NEVER invent skills, projects, metrics, or companies.\n"
    "6. NEVER infer or mention sensitive attributes "
    "(gender, race, religion, health, age, personality traits).\n"
    "7. If the CV is sparse, vague, or lacks project/competition evidence, "
    "add concise, properly accented Vietnamese warnings in `ambiguities`.\n"
)

# Bilingual keyword rules for deterministic fallback when Gemini is unavailable
RULE_KEYWORD_PATTERNS: dict[str, re.Pattern[str]] = {
    "frontend_web": re.compile(
        r"\b(?:react|next\.?js|vue|angular|typescript|javascript|tailwind|html5?|css3?|frontend|front-end)\b",
        re.IGNORECASE,
    ),
    "backend_api": re.compile(
        r"\b(?:fastapi|django|flask|node\.?js|express|nestjs|spring\s*boot|golang|rest\s*api|graphql|backend|back-end|microservices?)\b",
        re.IGNORECASE,
    ),
    "mobile_app": re.compile(
        r"\b(?:flutter|react\s*native|swift|kotlin|android|ios\s*dev|mobile\s*app)\b",
        re.IGNORECASE,
    ),
    "devops_cloud": re.compile(
        r"\b(?:docker|kubernetes|k8s|aws|gcp|azure|ci/cd|github\s*actions|terraform|linux|nginx|devops|vercel|render)\b",
        re.IGNORECASE,
    ),
    "system_architecture": re.compile(
        r"\b(?:system\s*design|system\s*architecture|distributed\s*systems?|redis|kafka|rabbitmq|postgresql|mongodb|kiến\s*trúc\s*hệ\s*thống)\b",
        re.IGNORECASE,
    ),
    "embedded_iot": re.compile(
        r"\b(?:arduino|esp32|raspberry\s*pi|stm32|embedded|iot|mqtt|firmware|nhúng)\b",
        re.IGNORECASE,
    ),
    "data_analytics": re.compile(
        r"\b(?:pandas|numpy|data\s*analy(?:sis|tics)|exploratory|matplotlib|seaborn|phân\s*tích\s*dữ\s*liệu|eda)\b",
        re.IGNORECASE,
    ),
    "machine_learning": re.compile(
        r"\b(?:scikit-learn|sklearn|xgboost|lightgbm|machine\s*learning|random\s*forest|regression|classification|học\s*máy)\b",
        re.IGNORECASE,
    ),
    "deep_learning_cv": re.compile(
        r"\b(?:pytorch|tensorflow|keras|opencv|yolo|computer\s*vision|deep\s*learning|cnn|resnet|thị\s*giác\s*máy\s*tính)\b",
        re.IGNORECASE,
    ),
    "nlp_llm": re.compile(
        r"\b(?:llm|gemini|openai|langchain|rag|transformers?|hugging\s*face|nlp|prompt\s*engineering|chatbot|xử\s*lý\s*ngôn\s*ngữ)\b",
        re.IGNORECASE,
    ),
    "data_engineering": re.compile(
        r"\b(?:airflow|spark|dbt|etl|data\s*pipeline|bigquery|snowflake|kafka|data\s*warehouse)\b",
        re.IGNORECASE,
    ),
    "sql_bi": re.compile(
        r"\b(?:sql|mysql|postgres|power\s*bi|powerbi|tableau|looker|metabase|excel\s*vba|pivot\s*table)\b",
        re.IGNORECASE,
    ),
    "business_analysis": re.compile(
        r"\b(?:business\s*analy(?:sis|st)|brd|srs|requirement|bpmn|uml|case\s*study|business\s*case|phân\s*tích\s*nghiệp\s*vụ|phân\s*tích\s*kinh\s*doanh)\b",
        re.IGNORECASE,
    ),
    "market_research": re.compile(
        r"\b(?:market\s*research|competitor|swot|pestel|tam\s*sam\s*som|nghiên\s*cứu\s*thị\s*trường|khảo\s*sát\s*khách\s*hàng)\b",
        re.IGNORECASE,
    ),
    "financial_modeling": re.compile(
        r"\b(?:financial\s*model(?:ing)?|dcf|valuation|unit\s*economics|p&l|roi|break-even|mô\s*hình\s*tài\s*chính|tài\s*chính)\b",
        re.IGNORECASE,
    ),
    "product_strategy": re.compile(
        r"\b(?:product\s*(?:strategy|management|manager|roadmap)|go-to-market|gtm|kpi|okr|chiến\s*lược\s*sản\s*phẩm)\b",
        re.IGNORECASE,
    ),
    "pitching_storytelling": re.compile(
        r"\b(?:pitch(?:ing)?\s*deck|storytelling|presentation|thuyết\s*trình|gọi\s*vốn|slide\s*deck)\b",
        re.IGNORECASE,
    ),
    "project_management": re.compile(
        r"\b(?:agile|scrum|jira|trello|notion|project\s*management|quản\s*lý\s*dự\s*án|team\s*lead|trưởng\s*nhóm)\b",
        re.IGNORECASE,
    ),
    "ui_ux_design": re.compile(
        r"\b(?:ui/ux|ux/ui|user\s*interface|user\s*experience|design\s*system|wireframe|thiết\s*kế\s*giao\s*diện)\b",
        re.IGNORECASE,
    ),
    "prototyping_figma": re.compile(
        r"\b(?:figma|prototype|prototyping|adobe\s*xd|sketch|framer|interactive\s*mockup)\b",
        re.IGNORECASE,
    ),
    "graphic_branding": re.compile(
        r"\b(?:photoshop|illustrator|canva|branding|brand\s*identity|poster|thiết\s*kế\s*đồ\s*họa|nhận\s*diện\s*thương\s*hiệu)\b",
        re.IGNORECASE,
    ),
    "user_research": re.compile(
        r"\b(?:user\s*research|usability\s*testing|persona|user\s*journey|interview|nghiên\s*cứu\s*người\s*dùng)\b",
        re.IGNORECASE,
    ),
    "motion_video": re.compile(
        r"\b(?:after\s*effects|premiere|capcut|motion\s*graphics|video\s*editing|animation|dựng\s*video)\b",
        re.IGNORECASE,
    ),
}

PROJECT_EVIDENCE_RE = re.compile(
    r"\b(?:project|projects|hackathon|competition|datathon|deployed|intern|internship|winner|award|"
    r"top\s*\d+|dự\s*án|đồ\s*án|cuộc\s*thi|thực\s*tập|giải\s*(?:nhất|nhì|ba)|triển\s*khai)\b",
    re.IGNORECASE,
)

HEADER_SKIP_RE = re.compile(
    r"(?:@|https?://|\[REDACTED_PHONE\]|curriculum\s*vitae|resume|profile|summary|contact|"
    r"skills|experience|education|kỹ\s*năng|kinh\s*nghiệm|học\s*vấn|thông\s*tin)",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ExtractedCVResult:
    """Normalized extraction result ready to assemble into AstronautPass."""

    display_name: str
    primary_role: RoleType
    secondary_roles: list[RoleType]
    experience_level: ExperienceLevel
    summary_headline: str
    radar_scores: dict[RoleType, float]
    skills: list[SkillEvidence]
    ambiguities: list[str]
    telemetry: UsageTelemetry


def compute_radar_scores(skills: list[SkillEvidence]) -> dict[RoleType, float]:
    """Deterministically compute 4-axis radar scores from canonical skills."""
    radar: dict[RoleType, float] = {}
    for axis in ALL_ROLES:
        axis_scores = [s.radar_score for s in skills if s.axis == axis]
        if not axis_scores:
            radar[axis] = 1.5
        else:
            breadth_bonus = min(0.5, 0.25 * (len(axis_scores) - 1))
            radar[axis] = round(min(10.0, max(axis_scores) + breadth_bonus), 1)
    return radar


def _truncate_quote(quote: str) -> str:
    """Clean whitespace and trim evidence quote to <= 160 characters."""
    cleaned = re.sub(r"\s+", " ", quote).strip()
    if not cleaned:
        return "Đề cập trong hồ sơ CV."
    if len(cleaned) <= 160:
        return cleaned
    return f"{cleaned[:157].rstrip()}..."


def _normalize_gemini_payload(payload: GeminiCVPayload) -> dict[str, Any]:
    """Validate and clamp Gemini structured output against canonical skill taxonomy."""
    best_by_key: dict[str, SkillEvidence] = {}

    for item in payload.skills:
        key = item.skill_key.strip().lower()
        if key not in CANONICAL_SKILLS:
            continue
        canonical_axis, canonical_display = CANONICAL_SKILLS[key]
        tier = max(1, min(4, int(item.evidence_tier)))
        candidate = SkillEvidence(
            skill_key=key,
            display_name=item.display_name.strip() or canonical_display,
            axis=canonical_axis,
            evidence_tier=tier,
            evidence_label=EVIDENCE_TIER_LABELS[tier],
            radar_score=EVIDENCE_TIER_SCORES[tier],
            evidence_quote=_truncate_quote(item.evidence_quote),
        )
        existing = best_by_key.get(key)
        if existing is None or candidate.evidence_tier > existing.evidence_tier:
            best_by_key[key] = candidate

    skills = sorted(
        best_by_key.values(),
        key=lambda s: (-s.evidence_tier, s.axis, s.skill_key),
    )[:8]

    radar_scores = compute_radar_scores(skills)

    primary_role: RoleType = payload.primary_role
    secondary_roles: list[RoleType] = []
    for role in payload.secondary_roles:
        if role != primary_role and role not in secondary_roles:
            secondary_roles.append(role)

    display_name = payload.display_name.strip() or "Ứng viên Hustlyspace"
    summary_headline = (
        payload.summary_headline.strip()
        or f"Ứng viên định hướng vai trò {primary_role} sẵn sàng tham gia các cuộc thi sinh viên."
    )
    ambiguities = [a.strip() for a in payload.ambiguities if a.strip()]

    return {
        "display_name": display_name,
        "primary_role": primary_role,
        "secondary_roles": secondary_roles[:2],
        "experience_level": payload.experience_level,
        "summary_headline": summary_headline,
        "radar_scores": radar_scores,
        "skills": [s.model_dump() for s in skills],
        "ambiguities": ambiguities,
    }


def _infer_display_name(sanitized_text: str) -> str:
    """Heuristically extract candidate name from top lines of CV."""
    for raw_line in sanitized_text.splitlines()[:10]:
        line = raw_line.strip(" -|•:\t")
        if not line or len(line) > 70 or HEADER_SKIP_RE.search(line):
            continue
        # Strip role suffix after em-dash or pipe (e.g., "NGUYỄN NHẬT MINH — BUSINESS ANALYST")
        name_part = re.split(r"\s+[—–|\-]\s+", line, maxsplit=1)[0].strip()
        words = name_part.split()
        if 2 <= len(words) <= 6 and not any(ch.isdigit() for ch in name_part):
            return name_part.title() if name_part.isupper() else name_part
    return "Ứng viên Hustlyspace"


def _extract_rule_based(
    processed_pdf: ProcessedPDF,
    reason_note: str,
) -> dict[str, Any]:
    """Transparent deterministic keyword extractor used when Gemini is unavailable."""
    text = processed_pdf.sanitized_text
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    matched_skills: list[SkillEvidence] = []

    for skill_key, pattern in RULE_KEYWORD_PATTERNS.items():
        match = pattern.search(text)
        if not match:
            continue
        axis, display_name = CANONICAL_SKILLS[skill_key]

        # Locate containing line for a clean verbatim quote
        snippet = ""
        for idx, line in enumerate(lines):
            if pattern.search(line):
                snippet = line
                context_window = " ".join(lines[max(0, idx - 1) : min(len(lines), idx + 2)])
                break
        else:
            start = max(0, match.start() - 60)
            end = min(len(text), match.end() + 80)
            snippet = text[start:end]
            context_window = text[max(0, match.start() - 140) : min(len(text), match.end() + 140)]

        tier = 2 if PROJECT_EVIDENCE_RE.search(context_window) else 1
        matched_skills.append(
            SkillEvidence(
                skill_key=skill_key,
                display_name=display_name,
                axis=axis,
                evidence_tier=tier,
                evidence_label=EVIDENCE_TIER_LABELS[tier],
                radar_score=EVIDENCE_TIER_SCORES[tier],
                evidence_quote=_truncate_quote(snippet),
            )
        )

    matched_skills = sorted(
        matched_skills,
        key=lambda s: (-s.evidence_tier, s.axis, s.skill_key),
    )[:8]

    radar_scores = compute_radar_scores(matched_skills)

    if matched_skills:
        role_counts = {role: sum(1 for s in matched_skills if s.axis == role) for role in ALL_ROLES}
        primary_role: RoleType = max(
            ALL_ROLES,
            key=lambda r: (radar_scores[r], role_counts[r], -ALL_ROLES.index(r)),
        )
        secondary_roles: list[RoleType] = [
            r
            for r in sorted(
                [role for role in ALL_ROLES if role != primary_role],
                key=lambda role: (-radar_scores[role], ALL_ROLES.index(role)),
            )
            if radar_scores[r] >= 3.5
        ][:2]
    else:
        primary_role = "BA"
        secondary_roles = []

    experience_level: ExperienceLevel = (
        "Intermediate_Builder"
        if any(s.evidence_tier >= 2 for s in matched_skills)
        else "Freshman_Explorer"
    )
    display_name = _infer_display_name(text)
    if matched_skills:
        top_names = ", ".join(s.display_name for s in matched_skills[:3])
        summary_headline = (
            f"Ứng viên định hướng {primary_role} với thế mạnh {top_names} "
            "(trích xuất theo bộ quy tắc minh bạch)."
        )
    else:
        summary_headline = (
            "Hồ sơ mới — chưa đủ từ khóa kỹ năng rõ ràng; khuyến nghị tự điều chỉnh "
            "vai trò và điểm radar."
        )

    ambiguities = [reason_note]
    if processed_pdf.is_scanned_pdf:
        ambiguities.append(
            "PDF có ít văn bản có thể trích xuất (nghi ngờ bản scan ảnh); cần Gemini Vision "
            "để đọc đầy đủ nội dung."
        )
    elif len(matched_skills) < 2:
        ambiguities.append(
            "CV có ít bằng chứng kỹ năng/dự án cụ thể — bạn có thể cập nhật điểm radar thủ công."
        )

    return {
        "display_name": display_name,
        "primary_role": primary_role,
        "secondary_roles": secondary_roles,
        "experience_level": experience_level,
        "summary_headline": summary_headline,
        "radar_scores": radar_scores,
        "skills": [s.model_dump() for s in matched_skills],
        "ambiguities": ambiguities,
    }


def _build_result_from_payload(
    payload: dict[str, Any],
    telemetry: UsageTelemetry,
) -> ExtractedCVResult:
    """Rehydrate ExtractedCVResult from normalized dictionary."""
    skills = [SkillEvidence.model_validate(s) for s in payload["skills"]]
    radar_scores: dict[RoleType, float] = {
        role: float(payload["radar_scores"][role]) for role in ALL_ROLES
    }
    return ExtractedCVResult(
        display_name=str(payload["display_name"]),
        primary_role=payload["primary_role"],
        secondary_roles=list(payload.get("secondary_roles", [])),
        experience_level=payload["experience_level"],
        summary_headline=str(payload["summary_headline"]),
        radar_scores=radar_scores,
        skills=skills,
        ambiguities=list(payload.get("ambiguities", [])),
        telemetry=telemetry,
    )


TRANSIENT_ERROR_MARKERS = (
    "503",
    "429",
    "unavailable",
    "resource_exhausted",
    "timeout",
    "timed out",
    "deadline",
)
RETRY_SLEEP_SECONDS = 0.8


def _is_transient_error(exc: Exception) -> bool:
    """Detect transient Gemini errors (503/429/UNAVAILABLE/RESOURCE_EXHAUSTED/timeout)."""
    if isinstance(exc, TimeoutError):
        return True
    code = getattr(exc, "code", None)
    if code in (429, 503):
        return True
    text = f"{type(exc).__name__} {exc}".lower()
    return any(marker in text for marker in TRANSIENT_ERROR_MARKERS)


def _generate_with_retry(
    client: Any,
    settings: Settings,
    contents: Any,
    config: types.GenerateContentConfig,
) -> tuple[Any, str]:
    """Call Gemini: 2 attempts on primary model, then 1 on the fallback model if transient."""
    last_exc: Exception | None = None
    for attempt in range(2):
        if attempt > 0:
            time.sleep(RETRY_SLEEP_SECONDS)
        try:
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=contents,
                config=config,
            )
            return response, settings.gemini_model
        except Exception as exc:
            if not _is_transient_error(exc):
                raise
            last_exc = exc
            logger.warning(
                "Transient Gemini error on %s (attempt %d/2): %s",
                settings.gemini_model,
                attempt + 1,
                exc,
            )

    fallback_model = settings.gemini_fallback_model.strip()
    if fallback_model and fallback_model != settings.gemini_model:
        try:
            response = client.models.generate_content(
                model=fallback_model,
                contents=contents,
                config=config,
            )
            return response, fallback_model
        except Exception as exc:
            logger.warning("Gemini fallback model %s failed: %s", fallback_model, exc)
            raise

    assert last_exc is not None
    raise last_exc


def _call_gemini_single_shot(
    processed_pdf: ProcessedPDF,
    settings: Settings,
) -> tuple[dict[str, Any], ExecutionMode, int, int, int, str]:
    """Execute single-shot structured Gemini call (text or vision fallback for scans)."""
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=int(settings.gemini_timeout_seconds * 1000)),
    )

    if processed_pdf.is_scanned_pdf and processed_pdf.first_page_jpeg_bytes:
        execution_mode: ExecutionMode = "live_ai_vision"
        prompt_text = (
            "Đây là ảnh trang đầu của một CV dạng scan (ít text trích xuất trực tiếp). "
            "Hãy đọc nội dung CV trong ảnh và trả về JSON đúng schema.\n"
            f"Text phụ trích xuất được (nếu có):\n{processed_pdf.sanitized_text}\n"
            f"Các đường dẫn đã phát hiện: {', '.join(processed_pdf.detected_links) or 'Không có'}"
        )
        contents: Any = [
            prompt_text,
            types.Part.from_bytes(
                data=processed_pdf.first_page_jpeg_bytes,
                mime_type="image/jpeg",
            ),
        ]
    else:
        execution_mode = "live_ai"
        contents = (
            "Phân tích CV sinh viên sau đây và trả về JSON đúng schema:\n\n"
            f"{processed_pdf.sanitized_text}\n\n"
            f"Các đường dẫn đã phát hiện: {', '.join(processed_pdf.detected_links) or 'Không có'}"
        )

    config = types.GenerateContentConfig(
        system_instruction=f"{_today_date_instruction()}\n\n{SYSTEM_PROMPT}",
        response_mime_type="application/json",
        response_schema=GeminiCVPayload,
        temperature=0.0,
    )
    response, used_model = _generate_with_retry(client, settings, contents, config)

    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, GeminiCVPayload):
        gemini_payload = parsed
    else:
        raw_json = getattr(response, "text", None)
        if not raw_json:
            raise ValueError("Gemini returned empty response text")
        gemini_payload = GeminiCVPayload.model_validate_json(raw_json)

    normalized = _normalize_gemini_payload(gemini_payload)

    usage = getattr(response, "usage_metadata", None)
    prompt_tokens = int(getattr(usage, "prompt_token_count", 0) or 0)
    output_tokens = int(getattr(usage, "candidates_token_count", 0) or 0)
    total_tokens = int(getattr(usage, "total_token_count", 0) or (prompt_tokens + output_tokens))

    return normalized, execution_mode, prompt_tokens, output_tokens, total_tokens, used_model


def extract_cv_profile(
    processed_pdf: ProcessedPDF,
    db: Database,
    settings: Settings,
    use_cache: bool = True,
) -> ExtractedCVResult:
    """Extract Astronaut profile using SHA-256 cache -> single-shot Gemini -> rule fallback."""
    started = time.perf_counter()

    if use_cache:
        cached = db.get_cv_cache(cv_cache_key(processed_pdf.file_hash))
        if cached is not None and cached.get("source_mode") in ("live_ai", "live_ai_vision"):
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            telemetry = UsageTelemetry(
                execution_mode="cached_sha256",
                model_name=str(cached.get("model_name", settings.gemini_model)),
                prompt_tokens=0,
                output_tokens=0,
                total_tokens=0,
                latency_ms=elapsed_ms,
                cache_hit=True,
            )
            return _build_result_from_payload(cached, telemetry)

    if settings.ai_configured:
        try:
            (
                normalized,
                execution_mode,
                prompt_tokens,
                output_tokens,
                total_tokens,
                used_model,
            ) = _call_gemini_single_shot(processed_pdf, settings)

            cache_record = {
                **normalized,
                "source_mode": execution_mode,
                "model_name": used_model,
            }
            if use_cache:
                db.set_cv_cache(
                    file_hash=cv_cache_key(processed_pdf.file_hash),
                    extracted_payload=cache_record,
                    model_name=used_model,
                )

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            telemetry = UsageTelemetry(
                execution_mode=execution_mode,
                model_name=used_model,
                prompt_tokens=prompt_tokens,
                output_tokens=output_tokens,
                total_tokens=total_tokens,
                latency_ms=elapsed_ms,
                cache_hit=False,
            )
            return _build_result_from_payload(normalized, telemetry)
        except Exception as exc:
            logger.warning(
                "Gemini extraction failed; falling back to deterministic rule extractor: %s",
                exc,
            )
            reason_note = (
                "AI trực tiếp (Gemini) tạm gián đoạn — hệ thống đã tự động chuyển sang bộ quy tắc "
                "từ khóa minh bạch (rule_fallback); bạn có thể điều chỉnh vai trò/điểm radar."
            )
            fallback_payload = _extract_rule_based(processed_pdf, reason_note=reason_note)
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            telemetry = UsageTelemetry(
                execution_mode="rule_fallback",
                model_name="deterministic-rule-fallback",
                prompt_tokens=0,
                output_tokens=0,
                total_tokens=0,
                latency_ms=elapsed_ms,
                cache_hit=False,
            )
            return _build_result_from_payload(fallback_payload, telemetry)

    # No API key configured: deterministic rule fallback (NEVER cached in cv_cache)
    reason_note = (
        "Chưa cấu hình GEMINI_API_KEY — kết quả được trích xuất minh bạch bằng bộ quy tắc từ khóa "
        "(rule_fallback); bạn có thể điều chỉnh vai trò hoặc điểm radar bất cứ lúc nào."
    )
    fallback_payload = _extract_rule_based(processed_pdf, reason_note=reason_note)

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    telemetry = UsageTelemetry(
        execution_mode="rule_fallback",
        model_name="deterministic-rule-fallback",
        prompt_tokens=0,
        output_tokens=0,
        total_tokens=0,
        latency_ms=elapsed_ms,
        cache_hit=False,
    )
    return _build_result_from_payload(fallback_payload, telemetry)
