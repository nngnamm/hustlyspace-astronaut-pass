"""Zero-cost PyMuPDF preprocessor: column-aware text, hidden links, trust signals, PII redaction."""

from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass
from urllib.parse import urlparse

import pymupdf as fitz

MAX_INSPECTED_PAGES = 3
MAX_SANITIZED_CHARS = 5500
SCANNED_TEXT_THRESHOLD = 120

URL_FULL_RE = re.compile(r"https?://[^\s,)>\]\"'<>]+", re.IGNORECASE)
BARE_GIT_RE = re.compile(
    r"(?<![A-Za-z0-9_@./-])(?:www\.)?(?:github\.com|gitlab\.com)/"
    r"[A-Za-z0-9][A-Za-z0-9_.-]*[A-Za-z0-9_-]"
    r"(?:/[A-Za-z0-9](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?)?",
    re.IGNORECASE,
)
BARE_LINKEDIN_RE = re.compile(
    r"(?<![A-Za-z0-9_@./-])(?:www\.)?linkedin\.com/in/"
    r"[A-Za-z0-9][A-Za-z0-9_.%-]*[A-Za-z0-9_%-]",
    re.IGNORECASE,
)
BARE_PORTFOLIO_PATH_RE = re.compile(
    r"(?<![A-Za-z0-9_@./-])(?:www\.)?"
    r"(?:behance\.net|dribbble\.com|kaggle\.com|huggingface\.co)/"
    r"[A-Za-z0-9][A-Za-z0-9_.-]*[A-Za-z0-9_-]",
    re.IGNORECASE,
)
BARE_PORTFOLIO_HOST_RE = re.compile(
    r"(?<![A-Za-z0-9_@./-])[A-Za-z0-9-]+\."
    r"(?:vercel\.app|netlify\.app|notion\.site|github\.io)"
    r"(?:/[^\s,)>\]\"'<>]*)?",
    re.IGNORECASE,
)
EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_RE = re.compile(r"(?<!\d)(?:\+84|84|0)(?:[\s.\-]?\d){8,10}(?!\d)")

PORTFOLIO_DOMAINS = (
    "behance.net",
    "dribbble.com",
    "kaggle.com",
    "huggingface.co",
    "vercel.app",
    "netlify.app",
    "notion.site",
    "github.io",
)

TRAILING_PUNCT = ".,;:)>]\"'"
IGNORED_URI_SCHEMES = ("tel:", "mailto:", "javascript:", "data:")
PHONE_ONLY_HOST_RE = re.compile(r"^[+\d.\-\s]+$")


class PDFValidationError(ValueError):
    """Raised when uploaded PDF fails size, header, encryption, or integrity checks."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class TrustSignals:
    """Deterministic trust signal points extracted from CV links and emails."""

    edu_email: int
    github_or_gitlab: int
    linkedin: int
    portfolio: int
    base_trust_score: int
    detected_links: list[str]


@dataclass(frozen=True)
class ProcessedPDF:
    """Structured output of zero-cost PyMuPDF preprocessing."""

    file_hash: str
    page_count: int
    extracted_pages: int
    raw_text: str
    sanitized_text: str
    detected_links: list[str]
    detected_emails: list[str]
    trust_signals: TrustSignals
    is_scanned_pdf: bool
    first_page_jpeg_bytes: bytes | None


def _clean_url(raw_url: str) -> str:
    """Validate and sanitize a web URL, excluding non-HTTP/PII URI schemes."""
    cleaned = raw_url.strip().rstrip(TRAILING_PUNCT)
    if not cleaned:
        return ""

    lowered = cleaned.lower()
    if lowered.startswith(IGNORED_URI_SCHEMES):
        return ""

    # Reject any other explicit non-http(s) scheme (e.g., ftp:, skype:, sms:)
    if "://" in lowered and not lowered.startswith(("http://", "https://")):
        return ""
    if ":" in lowered.split("/", 1)[0] and not lowered.startswith(("http://", "https://")):
        # Allow host:port only if preceded by a hostname with a dot; reject schemes like tel:
        scheme_candidate = lowered.split(":", 1)[0]
        if "." not in scheme_candidate:
            return ""

    if not lowered.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"

    parsed = urlparse(cleaned)
    hostname = (parsed.hostname or "").strip().lower()
    if (
        parsed.scheme not in ("http", "https")
        or not hostname
        or "." not in hostname
        or any(ch.isspace() for ch in hostname)
        or PHONE_ONLY_HOST_RE.fullmatch(hostname)
        or "tel:" in cleaned.lower()
    ):
        return ""

    netloc = parsed.netloc
    if parsed.hostname and parsed.hostname != hostname:
        netloc = netloc.replace(parsed.hostname, hostname, 1)
    return parsed._replace(scheme=parsed.scheme.lower(), netloc=netloc).geturl()


def _canonical_url_key(url: str) -> str:
    """Normalize URL for case-insensitive deduplication."""
    key = url.lower()
    for prefix in ("https://", "http://"):
        if key.startswith(prefix):
            key = key[len(prefix) :]
    if key.startswith("www."):
        key = key[4:]
    return key.rstrip("/")


def _extract_page_text_column_aware(page: fitz.Page) -> str:
    """Extract text from a page without interleaving 2-column Canva/Figma layouts."""
    page_width = float(page.rect.width) if page.rect.width > 0 else 595.0
    blocks = page.get_text("blocks")
    text_blocks = [
        b
        for b in blocks
        if len(b) >= 7 and b[6] == 0 and isinstance(b[4], str) and b[4].strip()
    ]
    if not text_blocks:
        return ""

    full_width = [b for b in text_blocks if (b[2] - b[0]) > page_width * 0.65]
    non_full = [b for b in text_blocks if (b[2] - b[0]) <= page_width * 0.65]

    left_blocks = [
        b for b in non_full if b[0] < page_width * 0.42 and b[2] < page_width * 0.58
    ]
    left_ids = {id(b) for b in left_blocks}
    right_blocks = [
        b for b in non_full if b[0] > page_width * 0.40 and id(b) not in left_ids
    ]
    right_ids = {id(b) for b in right_blocks}
    other_blocks = [
        b for b in non_full if id(b) not in left_ids and id(b) not in right_ids
    ]

    if left_blocks and right_blocks:
        min_col_y0 = min(b[1] for b in left_blocks + right_blocks)
        spanning_blocks = full_width + other_blocks
        top_headers = sorted(
            [b for b in spanning_blocks if b[1] <= min_col_y0 + 10.0],
            key=lambda b: (b[1], b[0]),
        )
        bottom_spanning = sorted(
            [b for b in spanning_blocks if b[1] > min_col_y0 + 10.0],
            key=lambda b: (b[1], b[0]),
        )
        ordered = (
            top_headers
            + sorted(left_blocks, key=lambda b: (b[1], b[0]))
            + sorted(right_blocks, key=lambda b: (b[1], b[0]))
            + bottom_spanning
        )
    else:
        ordered = sorted(text_blocks, key=lambda b: (b[1], b[0]))

    raw_page = "\n".join(str(b[4]).strip() for b in ordered)
    return unicodedata.normalize("NFC", raw_page)


def _redact_email_match(match: re.Match[str]) -> str:
    """Redact personal email handles while preserving .edu/.edu.vn academic domains."""
    email = match.group(0)
    domain = email.split("@", 1)[1].lower()
    if domain.endswith(".edu") or domain.endswith(".edu.vn"):
        return f"[REDACTED_EDU_EMAIL@{domain}]"
    return "[REDACTED_EMAIL]"


def _sanitize_text(raw_text: str) -> str:
    """Redact emails and phone numbers, normalize excessive whitespace, and cap token footprint."""
    redacted = EMAIL_RE.sub(_redact_email_match, raw_text)
    redacted = PHONE_RE.sub("[REDACTED_PHONE]", redacted)
    normalized = re.sub(r"[ \t]+", " ", redacted)
    normalized = re.sub(r"\n[ \t]+", "\n", normalized)
    normalized = re.sub(r"\n{3,}", "\n\n", normalized)
    return normalized.strip()[:MAX_SANITIZED_CHARS]


def _extract_links_and_signals(
    raw_text: str,
    annotation_uris: list[str],
) -> tuple[list[str], list[str], TrustSignals]:
    """Combine PDF hyperlink annotations and regex matches into deterministic trust signals."""
    emails_seen: dict[str, str] = {}
    urls_seen: dict[str, str] = {}

    def add_email(candidate: str) -> None:
        cleaned = candidate.strip().rstrip(TRAILING_PUNCT).lower()
        if cleaned and "@" in cleaned:
            emails_seen.setdefault(cleaned, cleaned)

    def add_url(candidate: str) -> None:
        cleaned = _clean_url(candidate)
        if not cleaned:
            return
        key = _canonical_url_key(cleaned)
        if key:
            urls_seen.setdefault(key, cleaned)

    for uri in annotation_uris:
        stripped = uri.strip()
        if not stripped:
            continue
        lowered_uri = stripped.lower()
        if lowered_uri.startswith("mailto:"):
            add_email(stripped[7:].split("?")[0])
            continue
        if lowered_uri.startswith(IGNORED_URI_SCHEMES):
            continue
        add_url(stripped)

    for match in EMAIL_RE.findall(raw_text):
        add_email(match)

    for pattern in (
        URL_FULL_RE,
        BARE_GIT_RE,
        BARE_LINKEDIN_RE,
        BARE_PORTFOLIO_PATH_RE,
        BARE_PORTFOLIO_HOST_RE,
    ):
        for match in pattern.findall(raw_text):
            add_url(match)

    detected_emails = list(emails_seen.values())
    detected_urls = list(urls_seen.values())

    edu_domains: list[str] = []
    for email in detected_emails:
        domain = email.split("@", 1)[1]
        if (domain.endswith(".edu") or domain.endswith(".edu.vn")) and domain not in edu_domains:
            edu_domains.append(domain)

    edu_email = 20 if edu_domains else 0
    github_or_gitlab = (
        15
        if any(("github.com/" in u.lower() or "gitlab.com/" in u.lower()) for u in detected_urls)
        else 0
    )
    linkedin = 15 if any("linkedin.com/in/" in u.lower() for u in detected_urls) else 0
    portfolio = (
        10
        if any(any(dom in u.lower() for dom in PORTFOLIO_DOMAINS) for u in detected_urls)
        else 0
    )
    base_trust_score = min(100, 40 + edu_email + github_or_gitlab + linkedin + portfolio)

    sanitized_links = list(detected_urls)
    signals = TrustSignals(
        edu_email=edu_email,
        github_or_gitlab=github_or_gitlab,
        linkedin=linkedin,
        portfolio=portfolio,
        base_trust_score=base_trust_score,
        detected_links=sanitized_links,
    )
    return sanitized_links, detected_emails, signals


def process_pdf(
    pdf_bytes: bytes,
    max_pdf_bytes: int = 5 * 1024 * 1024,
) -> ProcessedPDF:
    """Validate, extract column-aware text, detect hidden links, redact PII, and check scans."""
    if not pdf_bytes:
        raise PDFValidationError(
            "File PDF trống / Uploaded PDF file is empty.",
            status_code=400,
        )
    if len(pdf_bytes) > max_pdf_bytes:
        limit_mb = max(1, max_pdf_bytes // (1024 * 1024))
        raise PDFValidationError(
            f"File PDF vượt quá giới hạn {limit_mb}MB / PDF exceeds {limit_mb}MB limit.",
            status_code=413,
        )
    if not pdf_bytes.startswith(b"%PDF-"):
        raise PDFValidationError(
            "File không đúng định dạng PDF hợp lệ (%PDF-) / Invalid PDF file header.",
            status_code=400,
        )

    file_hash = hashlib.sha256(pdf_bytes).hexdigest()

    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise PDFValidationError(
            "Không thể đọc file PDF bị hỏng / Corrupted or unreadable PDF file.",
            status_code=400,
        ) from exc

    with doc:
        if doc.needs_pass:
            raise PDFValidationError(
                "File PDF đang được đặt mật khẩu bảo vệ / Password-protected PDF is not supported.",
                status_code=400,
            )
        page_count = len(doc)
        if page_count == 0:
            raise PDFValidationError(
                "File PDF không có trang nào / PDF contains zero pages.",
                status_code=400,
            )

        extracted_pages = min(MAX_INSPECTED_PAGES, page_count)
        page_texts: list[str] = []
        annotation_uris: list[str] = []

        for page_idx in range(extracted_pages):
            page = doc[page_idx]
            page_text = _extract_page_text_column_aware(page)
            if page_text:
                page_texts.append(page_text)
            for link in page.get_links():
                uri = link.get("uri")
                if isinstance(uri, str) and uri.strip():
                    annotation_uris.append(uri.strip())

        raw_text = unicodedata.normalize("NFC", "\n\n".join(page_texts))
        detected_links, detected_emails, trust_signals = _extract_links_and_signals(
            raw_text=raw_text,
            annotation_uris=annotation_uris,
        )
        sanitized_text = _sanitize_text(raw_text)

        is_scanned_pdf = False
        first_page_jpeg_bytes: bytes | None = None
        if len(sanitized_text.strip()) < SCANNED_TEXT_THRESHOLD and page_count > 0:
            is_scanned_pdf = True
            pixmap = doc[0].get_pixmap(dpi=150)
            first_page_jpeg_bytes = pixmap.tobytes("jpeg")

    return ProcessedPDF(
        file_hash=file_hash,
        page_count=page_count,
        extracted_pages=extracted_pages,
        raw_text=raw_text,
        sanitized_text=sanitized_text,
        detected_links=detected_links,
        detected_emails=detected_emails,
        trust_signals=trust_signals,
        is_scanned_pdf=is_scanned_pdf,
        first_page_jpeg_bytes=first_page_jpeg_bytes,
    )
