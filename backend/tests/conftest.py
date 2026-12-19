"""Shared pytest fixtures and programmatic PyMuPDF test document builders."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pymupdf as fitz
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.db.database import Database
from app.main import create_app


def build_two_column_vietnamese_cv_pdf() -> bytes:
    """Create a 2-column Vietnamese CV PDF with hidden GitHub URI, .edu.vn email, and phone."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)

    # Full-width top header (width = 515 > 0.65 * 595)
    page.insert_htmlbox(
        fitz.Rect(40, 25, 555, 80),
        (
            "<p style='font-family: sans-serif; font-size: 15px; font-weight: bold;'>"
            "NGUYỄN NHẬT MINH — BUSINESS ANALYST"
            "</p>"
        ),
    )

    # Left column (x0=40 < 0.42*595, x1=240 < 0.58*595)
    page.insert_htmlbox(
        fitz.Rect(40, 110, 240, 225),
        (
            "<div style='font-family: sans-serif; font-size: 10px;'>"
            "<p>LEFT_COL_1: Thông tin liên hệ</p>"
            "<p>Email: minh.nn@hust.edu.vn</p>"
            "<p>SĐT: 0912345678</p>"
            "</div>"
        ),
    )
    page.insert_htmlbox(
        fitz.Rect(40, 240, 240, 390),
        (
            "<div style='font-family: sans-serif; font-size: 10px;'>"
            "<p>LEFT_COL_2: Kỹ năng chuyên môn</p>"
            "<p>Business Analysis, SQL, PowerBI, Figma</p>"
            "<p>Phân tích dữ liệu và mô hình tài chính DCF</p>"
            "</div>"
        ),
    )

    # Right column (x0=310 > 0.40*595)
    page.insert_htmlbox(
        fitz.Rect(310, 110, 555, 225),
        (
            "<div style='font-family: sans-serif; font-size: 10px;'>"
            "<p>RIGHT_COL_1: Kinh nghiệm dự án</p>"
            "<p>Dự án hackathon nền tảng EdTech ứng dụng AI và phân tích dữ liệu</p>"
            "</div>"
        ),
    )
    page.insert_htmlbox(
        fitz.Rect(310, 240, 555, 390),
        (
            "<div style='font-family: sans-serif; font-size: 10px;'>"
            "<p>RIGHT_COL_2: Thành tích nổi bật</p>"
            "<p>Giải Nhất cuộc thi Vietnam Business Case 2025</p>"
            "<p>Thực tập sinh Strategy &amp; Product Roadmap</p>"
            "</div>"
        ),
    )

    # Hidden hyperlink annotation (not printed in visible text, mimics Canva icon link)
    page.insert_link(
        {
            "kind": fitz.LINK_URI,
            "from": fitz.Rect(40, 120, 140, 145),
            "uri": "https://github.com/testuser",
        }
    )

    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def build_scanned_blank_pdf() -> bytes:
    """Create a 1-page PDF with vector graphics only (no text) simulating a scanned CV."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    shape = page.new_shape()
    shape.draw_rect(fitz.Rect(60, 60, 535, 780))
    shape.finish(color=(0.2, 0.4, 0.7), fill=(0.95, 0.97, 1.0))
    shape.commit()
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.fixture()
def tmp_db_path(tmp_path: Path) -> Path:
    """Provide an isolated SQLite database path per test."""
    return tmp_path / "test_hustly.db"


@pytest.fixture()
def db(tmp_db_path: Path) -> Database:
    """Provide an initialized isolated Database instance."""
    database = Database(str(tmp_db_path))
    database.init_db()
    return database


@pytest.fixture()
def client(tmp_db_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    """Provide an isolated FastAPI TestClient with empty GEMINI_API_KEY and temp SQLite DB."""
    monkeypatch.setenv("DATABASE_PATH", str(tmp_db_path))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.setenv("SKIP_LIVE_LINK_CHECK", "true")
    monkeypatch.setenv("DISABLE_RATE_LIMIT", "true")
    get_settings.cache_clear()

    settings = Settings(
        database_path=str(tmp_db_path),
        gemini_api_key="",
        gemini_model="gemini-3.5-flash-lite",
        skip_live_link_check=True,
        disable_rate_limit=True,
    )
    app = create_app(settings_override=settings)
    with TestClient(app) as test_client:
        yield test_client

    get_settings.cache_clear()
