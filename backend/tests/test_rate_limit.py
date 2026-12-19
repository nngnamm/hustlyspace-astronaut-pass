"""Tests for live-AI-only sliding-window rate limiter."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.schemas.models import GeminiCVPayload, GeminiSkillItem
from app.services import cv_extractor
from tests.conftest import build_two_column_vietnamese_cv_pdf


def test_live_ai_rate_limit_blocks_only_cache_misses(
    tmp_db_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Exceeding live AI limit returns 429; cached SHA-256 and sample onboarding still succeed."""

    class FakeModels:
        def generate_content(self, **_kwargs: Any) -> Any:
            parsed = GeminiCVPayload(
                display_name="Nguyễn Nhật Minh",
                primary_role="BA",
                secondary_roles=["Data"],
                experience_level="Competition_Ready",
                summary_headline="Ứng viên BA có kỹ năng phân tích và SQL.",
                skills=[
                    GeminiSkillItem(
                        skill_key="business_analysis",
                        display_name="Business Analysis",
                        axis="BA",
                        evidence_tier=3,
                        evidence_quote="Giải Nhất cuộc thi Vietnam Business Case 2025",
                    )
                ],
                ambiguities=[],
            )
            usage = SimpleNamespace(
                prompt_token_count=300,
                candidates_token_count=120,
                total_token_count=420,
            )
            return SimpleNamespace(
                parsed=parsed,
                text=parsed.model_dump_json(),
                usage_metadata=usage,
            )

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            self.models = FakeModels()

    monkeypatch.setattr(cv_extractor.genai, "Client", FakeClient)

    settings = Settings(
        database_path=str(tmp_db_path),
        gemini_api_key="test-gemini-key",
        gemini_model="gemini-3.5-flash-lite",
        skip_live_link_check=True,
        rate_limit_live_ai_per_hour=2,
        disable_rate_limit=False,
    )
    app = create_app(settings_override=settings)
    base_pdf = build_two_column_vietnamese_cv_pdf()
    headers = {"X-Forwarded-For": "203.0.113.42, 10.0.0.1"}

    with TestClient(app) as test_client:
        # 1st unique live AI upload -> allowed (1/2)
        resp_1 = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv1.pdf", base_pdf, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
            headers=headers,
        )
        assert resp_1.status_code == 200
        assert resp_1.json()["astronaut_pass"]["telemetry"]["execution_mode"] == "live_ai"

        # 2nd unique live AI upload -> allowed (2/2)
        pdf_2 = base_pdf + b"\n%unique-2"
        resp_2 = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv2.pdf", pdf_2, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
            headers=headers,
        )
        assert resp_2.status_code == 200

        # 3rd unique live AI upload from same IP -> 429 with Retry-After & structured JSON
        pdf_3 = base_pdf + b"\n%unique-3"
        resp_3 = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv3.pdf", pdf_3, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
            headers=headers,
        )
        assert resp_3.status_code == 429
        assert int(resp_3.headers["Retry-After"]) >= 1
        assert resp_3.json()["error_code"] == "RATE_LIMIT_EXCEEDED"

        # Re-uploading 1st cached PDF STILL succeeds (cached_sha256 is NEVER rate-limited!)
        cached_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv1_again.pdf", base_pdf, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
            headers=headers,
        )
        assert cached_resp.status_code == 200
        assert (
            cached_resp.json()["astronaut_pass"]["telemetry"]["execution_mode"] == "cached_sha256"
        )

        # Sample CV onboarding STILL succeeds (NEVER rate-limited!)
        sample_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            data={"sample_id": "sample_minh_ba", "goal": "try_hard", "hours_per_week": "5_10"},
            headers=headers,
        )
        assert sample_resp.status_code == 200

        # Different client IP in X-Forwarded-For has its own fresh quota
        other_ip_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv3_other_ip.pdf", pdf_3, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
            headers={"X-Forwarded-For": "198.51.100.77"},
        )
        assert other_ip_resp.status_code == 200
