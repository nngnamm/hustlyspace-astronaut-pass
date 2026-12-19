"""Unit tests for zero-cost PyMuPDF preprocessor."""

from __future__ import annotations

import unicodedata

import pymupdf as fitz
import pytest

from app.services.pdf_processor import PDFValidationError, process_pdf
from tests.conftest import build_scanned_blank_pdf, build_two_column_vietnamese_cv_pdf


def test_two_column_vietnamese_cv_extraction_and_signals() -> None:
    """Verify non-interleaved columns, Vietnamese NFC, hidden links, phone redaction, and trust."""
    pdf_bytes = build_two_column_vietnamese_cv_pdf()
    result = process_pdf(pdf_bytes)

    assert result.page_count == 1
    assert result.extracted_pages == 1
    assert result.is_scanned_pdf is False
    assert result.first_page_jpeg_bytes is None
    assert len(result.file_hash) == 64

    text = result.sanitized_text
    assert unicodedata.is_normalized("NFC", text)
    assert "NGUYỄN NHẬT MINH" in text
    assert "Kỹ năng chuyên môn" in text

    # (a) Header first, then all LEFT_COL blocks before any RIGHT_COL block (not interleaved)
    idx_header = text.index("NGUYỄN NHẬT MINH")
    idx_left_1 = text.index("LEFT_COL_1")
    idx_left_2 = text.index("LEFT_COL_2")
    idx_right_1 = text.index("RIGHT_COL_1")
    idx_right_2 = text.index("RIGHT_COL_2")
    assert idx_header < idx_left_1 < idx_left_2 < idx_right_1 < idx_right_2

    # (b) Hidden GitHub link extracted from PDF annotation
    assert "https://github.com/testuser" in result.detected_links
    assert result.trust_signals.github_or_gitlab == 15

    # (c) .edu.vn email detected, redacted in sanitized_text, and phone number redacted
    assert "minh.nn@hust.edu.vn" in result.detected_emails
    assert "minh.nn@hust.edu.vn" not in text
    assert "[REDACTED_EDU_EMAIL@hust.edu.vn]" in text
    assert result.trust_signals.edu_email == 20
    assert "0912345678" not in text
    assert "[REDACTED_PHONE]" in text

    # (d) Exact Base Trust Score: base(40) + edu(20) + github(15) = 75
    assert result.trust_signals.linkedin == 0
    assert result.trust_signals.portfolio == 0
    assert result.trust_signals.base_trust_score == 75


def test_invalid_non_pdf_bytes_raises_validation_error() -> None:
    """Reject non-PDF bytes, corrupted PDFs, and oversized uploads with proper status codes."""
    with pytest.raises(PDFValidationError) as non_pdf_exc:
        process_pdf(b"Hello, this is plain text, not a PDF!")
    assert non_pdf_exc.value.status_code == 400

    with pytest.raises(PDFValidationError) as corrupt_exc:
        process_pdf(b"%PDF-1.7\nthis-is-corrupted-binary-stream")
    assert corrupt_exc.value.status_code == 400

    oversized = b"%PDF-1.4\n" + (b"0" * 2048)
    with pytest.raises(PDFValidationError) as size_exc:
        process_pdf(oversized, max_pdf_bytes=1024)
    assert size_exc.value.status_code == 413


def test_scanned_blank_pdf_triggers_vision_fallback() -> None:
    """Blank/image-only PDF triggers is_scanned_pdf=True and renders page-0 JPEG."""
    pdf_bytes = build_scanned_blank_pdf()
    result = process_pdf(pdf_bytes)

    assert result.is_scanned_pdf is True
    assert result.first_page_jpeg_bytes is not None
    assert len(result.first_page_jpeg_bytes) > 100
    assert result.first_page_jpeg_bytes.startswith(b"\xff\xd8")


def test_tel_and_non_web_uri_links_excluded_from_detected_links() -> None:
    """Verify tel:, mailto:, javascript:, and data: PDF links never leak into detected_links."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_htmlbox(
        fitz.Rect(40, 40, 555, 200),
        (
            "<div style='font-family: sans-serif; font-size: 11px;'>"
            "<p>NGUYỄN VĂN AN — SOFTWARE ENGINEER</p>"
            "<p>Dự án Python FastAPI, Docker, SQL và hệ thống phân tích dữ liệu sinh viên.</p>"
            "<p>Portfolio và mã nguồn mở được cập nhật thường xuyên trên GitHub cá nhân.</p>"
            "</div>"
        ),
    )
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 40, 120, 60),
            "uri": "tel:+821090301843",
        }
    )
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 65, 120, 85),
            "uri": "TEL:0912345678",
        }
    )
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 90, 120, 110),
            "uri": "mailto:an.nv@hust.edu.vn",
        }
    )
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 115, 120, 135),
            "uri": "javascript:alert(1)",
        }
    )
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 140, 120, 160),
            "uri": "data:text/plain;base64,SGVsbG8=",
        }
    )
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 165, 120, 185),
            "uri": "https://github.com/safeuser",
        }
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    result = process_pdf(pdf_bytes)
    assert result.detected_links == ["https://github.com/safeuser"]
    assert all(link.startswith(("http://", "https://")) for link in result.detected_links)
    assert all("tel:" not in link.lower() for link in result.detected_links)
    assert all("821090301843" not in link for link in result.detected_links)
    assert result.trust_signals.edu_email == 20
    assert result.trust_signals.github_or_gitlab == 15
    assert result.trust_signals.base_trust_score == 75


def test_bare_domain_links_normalized_without_false_positives() -> None:
    """Verify bare profile links normalize to https:// while ignoring bare words/email domains."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_htmlbox(
        fitz.Rect(40, 40, 555, 420),
        (
            "<div style='font-family: sans-serif; font-size: 11px;'>"
            "<p>NGUYỄN NAM — BACKEND ENGINEER</p>"
            "<p>Profiles: github.com/nngnamm, www.gitlab.com/team-alpha/hustly-core.</p>"
            "<p>LinkedIn: (linkedin.com/in/nguyen-nam); Repo: github.com/nngnamm/hustly-demo,</p>"
            "<p>Skills: Git, github, gitlab, LinkedIn, Docker, FastAPI.</p>"
            "<p>Invalid bare hosts: github.com, gitlab.com, linkedin.com/in/, github.com/a, "
            "linkedin.com/in/x.</p>"
            "<p>Email domains must never match as links: user@github.com and "
            "admin@github.com/org.</p>"
            "</div>"
        ),
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    result = process_pdf(pdf_bytes)
    links = result.detected_links
    assert "https://github.com/nngnamm" in links
    assert "https://www.gitlab.com/team-alpha/hustly-core" in links
    assert "https://linkedin.com/in/nguyen-nam" in links
    assert "https://github.com/nngnamm/hustly-demo" in links
    assert len(links) == 4
    assert all(link.startswith("https://") for link in links)
    assert all(not link.endswith((".", ",", ")", "]", ";")) for link in links)
    assert result.trust_signals.github_or_gitlab == 15
    assert result.trust_signals.linkedin == 15


def test_personal_and_edu_email_pii_redaction() -> None:
    """Verify personal emails redact fully while .edu emails keep domain & +20 trust points."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_htmlbox(
        fitz.Rect(40, 40, 555, 360),
        (
            "<div style='font-family: sans-serif; font-size: 11px;'>"
            "<p>TRẦN NAM — AI ENGINEER</p>"
            "<p>Personal: student.name@gmail.com | Backup: 0987654321@outlook.com</p>"
            "<p>University: nam@usth.edu.vn | Exchange: alice@mit.edu</p>"
            "<p>Phone: 0912345678</p>"
            "<p>Projects: FastAPI microservices, PyTorch NLP, SQL data pipeline.</p>"
            "</div>"
        ),
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    result = process_pdf(pdf_bytes)
    text = result.sanitized_text

    assert "student.name@gmail.com" not in text
    assert "@gmail.com" not in text
    assert "0987654321@outlook.com" not in text
    assert "@outlook.com" not in text
    assert "[REDACTED_EMAIL]" in text

    assert "nam@usth.edu.vn" not in text
    assert "[REDACTED_EDU_EMAIL@usth.edu.vn]" in text
    assert "alice@mit.edu" not in text
    assert "[REDACTED_EDU_EMAIL@mit.edu]" in text

    assert "0912345678" not in text
    assert "[REDACTED_PHONE]" in text

    assert "nam@usth.edu.vn" in result.detected_emails
    assert result.trust_signals.edu_email == 20
    assert result.trust_signals.base_trust_score >= 60
