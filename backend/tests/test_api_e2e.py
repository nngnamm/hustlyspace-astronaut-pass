"""End-to-end API tests: judge journey, session isolation, SHA-256 caching, and mocked Gemini."""

from __future__ import annotations

import hashlib
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.config import PROMPT_CACHE_VERSION, Settings
from app.db.database import Database
from app.main import create_app
from app.schemas.models import GeminiCVPayload, GeminiSkillItem
from app.services import cv_extractor
from tests.conftest import build_scanned_blank_pdf, build_two_column_vietnamese_cv_pdf


def test_root_health_and_samples_endpoints(client: TestClient) -> None:
    """Verify root metadata, health status, and 3 sample CV options."""
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert root_resp.json()["health"] == "/api/v1/health"

    health_resp = client.get("/api/v1/health")
    assert health_resp.status_code == 200
    health = health_resp.json()
    assert health["status"] == "ok"
    assert health["db_status"] == "ok"
    assert health["ai_configured"] is False
    assert health["gemini_model"] == "gemini-3.5-flash-lite"

    samples_resp = client.get("/api/v1/samples")
    assert samples_resp.status_code == 200
    samples = samples_resp.json()
    assert len(samples) == 3
    assert {s["sample_id"] for s in samples} == {
        "sample_minh_ba",
        "sample_an_dev",
        "sample_linh_data",
    }


def test_onboard_validation_and_invalid_pdf_returns_400(client: TestClient) -> None:
    """Missing input returns 422; invalid non-PDF bytes return HTTP 400."""
    missing_resp = client.post(
        "/api/v1/astronaut/onboard",
        data={"goal": "try_hard", "hours_per_week": "5_10"},
    )
    assert missing_resp.status_code == 422

    bad_pdf_resp = client.post(
        "/api/v1/astronaut/onboard",
        files={"file": ("not_a_pdf.pdf", b"plain text not pdf", "application/pdf")},
        data={"goal": "try_hard", "hours_per_week": "5_10"},
    )
    assert bad_pdf_resp.status_code == 400


def test_pdf_upload_rule_fallback_is_not_cached(client: TestClient) -> None:
    """Uploading the same PDF without Gemini API key runs rule_fallback and NEVER caches it."""
    pdf_bytes = build_two_column_vietnamese_cv_pdf()

    first_resp = client.post(
        "/api/v1/astronaut/onboard",
        files={"file": ("minh_cv.pdf", pdf_bytes, "application/pdf")},
        data={"goal": "try_hard", "hours_per_week": "5_10"},
    )
    assert first_resp.status_code == 200
    first_data = first_resp.json()
    first_pass = first_data["astronaut_pass"]
    assert first_pass["telemetry"]["execution_mode"] == "rule_fallback"
    assert first_pass["telemetry"]["cache_hit"] is False
    assert first_pass["trust"]["base_trust_score"] == 75
    assert "https://github.com/testuser" in first_pass["trust"]["detected_links"]

    second_resp = client.post(
        "/api/v1/astronaut/onboard",
        files={"file": ("minh_cv_again.pdf", pdf_bytes, "application/pdf")},
        data={"goal": "try_hard", "hours_per_week": "5_10"},
    )
    assert second_resp.status_code == 200
    second_data = second_resp.json()
    second_pass = second_data["astronaut_pass"]
    assert second_pass["astronaut_id"] != first_pass["astronaut_id"]
    assert second_pass["telemetry"]["execution_mode"] == "rule_fallback"
    assert second_pass["telemetry"]["cache_hit"] is False
    assert second_pass["telemetry"]["prompt_tokens"] == 0
    assert second_pass["telemetry"]["output_tokens"] == 0
    assert second_pass["telemetry"]["total_tokens"] == 0


def test_full_judge_journey_and_session_isolation(client: TestClient) -> None:
    """Verify onboard -> recalculate -> join -> review AND strict Session A/B join isolation."""
    # 1. Session A onboards with sample_minh_ba
    onboard_a = client.post(
        "/api/v1/astronaut/onboard",
        data={
            "sample_id": "sample_minh_ba",
            "goal": "try_hard",
            "hours_per_week": "5_10",
        },
    )
    assert onboard_a.status_code == 200
    data_a = onboard_a.json()
    session_a_id = data_a["astronaut_pass"]["astronaut_id"]
    assert data_a["astronaut_pass"]["telemetry"]["execution_mode"] == "cached_sample"
    assert len(data_a["top_missions"]) == 3
    assert len(data_a["top_crews"]) == 3
    assert data_a["all_crews_count"] == 12
    assert data_a["all_missions_count"] == 6

    top_crew_initial = data_a["top_crews"][0]
    assert top_crew_initial["crew_id"] == "crew_orion"
    assert top_crew_initial["is_last_seat_to_launch"] is True
    assert top_crew_initial["open_seats"] == ["BA"]

    crew_keys = {"role_complement", "goal_time_alignment", "trust_score"}
    for crew in data_a["top_crews"]:
        sb = crew["score_breakdown"]
        assert set(sb.keys()) == crew_keys
        for val in sb.values():
            assert 0.0 <= val <= 100.0
        assert crew["match_percent"] == round(
            0.40 * sb["role_complement"]
            + 0.35 * sb["goal_time_alignment"]
            + 0.25 * sb["trust_score"]
        )

    mission_keys = {
        "skill_match",
        "requirement_match",
        "experience_match",
        "timeline_match",
        "category_match",
    }
    for mission in data_a["top_missions"]:
        sb = mission["score_breakdown"]
        assert set(sb.keys()) == mission_keys
        for val in sb.values():
            assert 0.0 <= val <= 100.0
        assert mission["match_percent"] == round(
            0.35 * sb["skill_match"]
            + 0.25 * sb["requirement_match"]
            + 0.20 * sb["experience_match"]
            + 0.10 * sb["timeline_match"]
            + 0.10 * sb["category_match"]
        )

    # 2. Recalculate with explore + lt5 + human-in-the-loop radar override (0 tokens)
    recalc_resp = client.post(
        "/api/v1/match/recalculate",
        json={
            "astronaut_id": session_a_id,
            "goal": "explore",
            "hours_per_week": "lt5",
            "radar_scores": {"BA": 9.2},
        },
    )
    assert recalc_resp.status_code == 200
    recalc_data = recalc_resp.json()
    assert recalc_data["astronaut_pass"]["telemetry"]["total_tokens"] == 0
    assert recalc_data["astronaut_pass"]["radar_scores"]["BA"] == 9.2
    assert recalc_data["top_crews"][0]["crew_id"] == "crew_verdant_spark"

    # Switch Session A back to try_hard / 5_10 and join crew_orion
    client.post(
        "/api/v1/match/recalculate",
        json={
            "astronaut_id": session_a_id,
            "goal": "try_hard",
            "hours_per_week": "5_10",
        },
    )

    # 3. Session A joins crew_orion (last BA seat)
    join_resp = client.post(
        "/api/v1/crews/crew_orion/join",
        json={
            "astronaut_id": session_a_id,
            "note": "Mình có kinh nghiệm Business Case và Financial Modeling!",
        },
    )
    assert join_resp.status_code == 200
    joined_crew = join_resp.json()["crew"]
    assert joined_crew["join_status"] == "joined"
    assert joined_crew["open_seats"] == []
    assert "BA" in joined_crew["filled_roles"]
    assert len(joined_crew["filled_roles"]) == 4

    # Persisted on GET /api/v1/astronaut/{session_a_id}
    get_a = client.get(f"/api/v1/astronaut/{session_a_id}")
    assert get_a.status_code == 200
    orion_for_a = next(c for c in get_a.json()["top_crews"] if c["crew_id"] == "crew_orion")
    assert orion_for_a["join_status"] == "joined"
    assert orion_for_a["open_seats"] == []

    # 4. Session B onboards independently and MUST NOT see Session A's join request
    onboard_b = client.post(
        "/api/v1/astronaut/onboard",
        data={
            "sample_id": "sample_minh_ba",
            "goal": "try_hard",
            "hours_per_week": "5_10",
        },
    )
    assert onboard_b.status_code == 200
    data_b = onboard_b.json()
    session_b_id = data_b["astronaut_pass"]["astronaut_id"]
    assert session_b_id != session_a_id

    orion_for_b = next(c for c in data_b["top_crews"] if c["crew_id"] == "crew_orion")
    assert orion_for_b["join_status"] == "open"
    assert orion_for_b["open_seats"] == ["BA"]
    assert len(orion_for_b["filled_roles"]) == 3

    # 5. Session A receives a 5-star peer review
    initial_rating = data_a["astronaut_pass"]["trust"]["effective_rating"]
    review_resp = client.post(
        "/api/v1/reviews",
        json={
            "astronaut_id": session_a_id,
            "reviewer_name": "Captain Hải",
            "mission_name": "HACK@HUSTLY AI Sprint",
            "deadline_score": 5,
            "contribution_score": 5,
            "communication_score": 5,
            "dropped_out": False,
            "comment": "Làm deck cực nhanh và đúng hạn!",
        },
    )
    assert review_resp.status_code == 200
    review_data = review_resp.json()
    assert review_data["updated_trust"]["review_count"] == 1
    assert review_data["updated_trust"]["effective_rating"] > initial_rating
    assert len(review_data["updated_top_crews"]) == 3
    assert len(review_data["review_history"]) == 1

    # Verify GET /api/v1/reviews/{session_a_id}
    history_resp = client.get(f"/api/v1/reviews/{session_a_id}")
    assert history_resp.status_code == 200
    assert len(history_resp.json()["review_history"]) == 1
    assert history_resp.json()["trust"]["review_count"] == 1

    # 6. Two dropout reviews flip Session A badge to High Dropout Risk (rose)
    for idx in range(2):
        drop_resp = client.post(
            "/api/v1/reviews",
            json={
                "astronaut_id": session_a_id,
                "reviewer_name": f"Teammate {idx}",
                "deadline_score": 2,
                "contribution_score": 2,
                "communication_score": 2,
                "dropped_out": True,
                "comment": "Rời nhóm trước deadline.",
            },
        )
        assert drop_resp.status_code == 200
    assert drop_resp.json()["updated_trust"]["dropout_incidents"] == 2
    assert drop_resp.json()["updated_trust"]["high_dropout_risk"] is True
    assert drop_resp.json()["updated_trust"]["badge_label"] == "High Dropout Risk"
    assert drop_resp.json()["updated_trust"]["badge_tone"] == "rose"
    orion_after_dropout = next(
        c for c in drop_resp.json()["updated_top_crews"] if c["crew_id"] == "crew_orion"
    )
    sb_drop = orion_after_dropout["score_breakdown"]
    assert sb_drop["trust_score"] <= 15.0
    assert orion_after_dropout["match_percent"] < top_crew_initial["match_percent"]
    assert orion_after_dropout["match_percent"] == round(
        0.40 * sb_drop["role_complement"]
        + 0.35 * sb_drop["goal_time_alignment"]
        + 0.25 * sb_drop["trust_score"]
    )


def _fake_gemini_response() -> Any:
    parsed = GeminiCVPayload(
        display_name="Nguyễn Nhật Minh",
        primary_role="BA",
        secondary_roles=[],
        experience_level="Competition_Ready",
        summary_headline="Ứng viên BA có thành tích Business Case.",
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
        prompt_token_count=100,
        candidates_token_count=50,
        total_token_count=150,
    )
    return SimpleNamespace(parsed=parsed, text=parsed.model_dump_json(), usage_metadata=usage)


@pytest.mark.parametrize(
    ("failing_models", "expected_model", "expected_calls"),
    [
        # 503 on attempt 1 -> attempt 2 succeeds on primary model
        (1, "gemini-3.5-flash-lite", ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite"]),
        # Primary fails twice -> fallback model succeeds
        (
            2,
            "gemini-3.5-flash",
            ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash"],
        ),
    ],
)
def test_transient_503_retries_then_succeeds_live_ai(
    tmp_db_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    failing_models: int,
    expected_model: str,
    expected_calls: list[str],
) -> None:
    """A transient 503 is retried (then fallback model) and still returns live_ai."""
    calls: list[str] = []

    class FakeModels:
        def generate_content(self, **kwargs: Any) -> Any:
            calls.append(kwargs["model"])
            if len(calls) <= failing_models:
                raise RuntimeError("503 UNAVAILABLE. This model is currently experiencing demand.")
            return _fake_gemini_response()

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            self.models = FakeModels()

    sleeps: list[float] = []
    monkeypatch.setattr(cv_extractor.genai, "Client", FakeClient)
    monkeypatch.setattr(cv_extractor.time, "sleep", lambda s: sleeps.append(s))

    settings = Settings(
        database_path=str(tmp_db_path),
        gemini_api_key="test-gemini-key",
        gemini_model="gemini-3.5-flash-lite",
        gemini_fallback_model="gemini-3.5-flash",
        skip_live_link_check=True,
        disable_rate_limit=True,
    )
    with TestClient(create_app(settings_override=settings)) as test_client:
        resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv.pdf", build_two_column_vietnamese_cv_pdf(), "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
        )
    assert resp.status_code == 200
    telemetry = resp.json()["astronaut_pass"]["telemetry"]
    assert telemetry["execution_mode"] == "live_ai"
    assert telemetry["model_name"] == expected_model
    assert telemetry["total_tokens"] == 150
    assert calls == expected_calls
    assert sleeps == [0.8]


def test_multi_tier_fallback_and_v3_cache_key(
    tmp_db_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Primary fails twice (503), fallback 1 fails (503), fallback 2 succeeds & caches under v3:."""
    calls: list[str] = []

    class FakeModels:
        def generate_content(self, **kwargs: Any) -> Any:
            model = kwargs["model"]
            calls.append(model)
            if len(calls) <= 3:
                raise RuntimeError(f"503 UNAVAILABLE on {model}")
            return _fake_gemini_response()

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            self.models = FakeModels()

    sleeps: list[float] = []
    monkeypatch.setattr(cv_extractor.genai, "Client", FakeClient)
    monkeypatch.setattr(cv_extractor.time, "sleep", lambda s: sleeps.append(s))

    settings = Settings(
        database_path=str(tmp_db_path),
        gemini_api_key="test-gemini-key",
        gemini_model="gemini-3.5-flash-lite",
        skip_live_link_check=True,
        disable_rate_limit=True,
    )
    assert PROMPT_CACHE_VERSION == "v3"
    assert settings.fallback_model_list == [
        "gemini-3.5-flash",
        "gemini-3.6-flash",
        "gemini-3.1-flash-lite",
    ]
    # Custom single fallback merges first, deduplicates, and excludes primary
    custom_settings = Settings(
        database_path=str(tmp_db_path),
        gemini_model="gemini-3.5-flash",
        gemini_fallback_model="gemini-custom-flash",
        gemini_fallback_models="gemini-3.5-flash, gemini-3.6-flash, gemini-custom-flash",
    )
    assert custom_settings.fallback_model_list == ["gemini-custom-flash", "gemini-3.6-flash"]

    pdf_bytes = build_two_column_vietnamese_cv_pdf()
    file_hash = hashlib.sha256(pdf_bytes).hexdigest()

    with TestClient(create_app(settings_override=settings)) as test_client:
        resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv.pdf", pdf_bytes, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
        )

    assert resp.status_code == 200
    telemetry = resp.json()["astronaut_pass"]["telemetry"]
    assert telemetry["execution_mode"] == "live_ai"
    assert telemetry["model_name"] == "gemini-3.6-flash"
    assert calls == [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-3.6-flash",
    ]
    assert sleeps == [0.8]

    db = Database(str(tmp_db_path))
    assert db.get_cv_cache(file_hash) is None
    assert db.get_cv_cache(f"v2:{file_hash}") is None
    v3_entry = db.get_cv_cache(f"v3:{file_hash}")
    assert v3_entry is not None
    assert v3_entry["model_name"] == "gemini-3.6-flash"


def test_mocked_gemini_live_ai_vision_and_error_fallback(
    tmp_db_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify live_ai, live_ai_vision (scanned PDF), SHA-256 cache hit, and exception fallback."""
    call_counter = {"count": 0, "fail": False}

    class FakeModels:
        def generate_content(self, **_kwargs: Any) -> Any:
            call_counter["count"] += 1
            if call_counter["fail"]:
                raise RuntimeError("Simulated Gemini outage")
            parsed = GeminiCVPayload(
                display_name="Nguyễn Nhật Minh",
                primary_role="BA",
                secondary_roles=["Data"],
                experience_level="Competition_Ready",
                summary_headline="Ứng viên BA có thành tích Business Case và SQL.",
                skills=[
                    GeminiSkillItem(
                        skill_key="business_analysis",
                        display_name="Business Analysis",
                        axis="BA",
                        evidence_tier=3,
                        evidence_quote="Giải Nhất cuộc thi Vietnam Business Case 2025",
                    ),
                    GeminiSkillItem(
                        skill_key="sql_bi",
                        display_name="SQL & Business Intelligence",
                        axis="Data",
                        evidence_tier=2,
                        evidence_quote="Business Analysis, SQL, PowerBI, Figma",
                    ),
                ],
                ambiguities=[],
            )
            usage = SimpleNamespace(
                prompt_token_count=420,
                candidates_token_count=180,
                total_token_count=600,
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
        disable_rate_limit=True,
    )
    app = create_app(settings_override=settings)

    with TestClient(app) as test_client:
        text_pdf = build_two_column_vietnamese_cv_pdf()
        live_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv.pdf", text_pdf, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
        )
        assert live_resp.status_code == 200
        live_tel = live_resp.json()["astronaut_pass"]["telemetry"]
        assert live_tel["execution_mode"] == "live_ai"
        assert live_tel["prompt_tokens"] == 420
        assert live_tel["output_tokens"] == 180
        assert live_tel["total_tokens"] == 600
        assert live_tel["cache_hit"] is False
        assert call_counter["count"] == 1

        # Same PDF hits SHA-256 cache without calling Gemini a second time
        cached_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv.pdf", text_pdf, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
        )
        assert cached_resp.status_code == 200
        cached_tel = cached_resp.json()["astronaut_pass"]["telemetry"]
        assert cached_tel["execution_mode"] == "cached_sha256"
        assert cached_tel["total_tokens"] == 0
        assert call_counter["count"] == 1

        # Scanned PDF routes through live_ai_vision
        scanned_pdf = build_scanned_blank_pdf()
        vision_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("scan.pdf", scanned_pdf, "application/pdf")},
            data={"goal": "explore", "hours_per_week": "lt5"},
        )
        assert vision_resp.status_code == 200
        vision_tel = vision_resp.json()["astronaut_pass"]["telemetry"]
        assert vision_tel["execution_mode"] == "live_ai_vision"
        assert call_counter["count"] == 2

        # Simulated Gemini outage falls back transparently to rule_fallback (and is NOT cached)
        call_counter["fail"] = True
        fresh_pdf = text_pdf + b"\n%cache-bust"
        fallback_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv_new.pdf", fresh_pdf, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
        )
        assert fallback_resp.status_code == 200
        fb_pass = fallback_resp.json()["astronaut_pass"]
        assert fb_pass["telemetry"]["execution_mode"] == "rule_fallback"
        assert fb_pass["telemetry"]["cache_hit"] is False
        assert len(fb_pass["ambiguities"]) >= 1

        # Repeating upload after outage recovers via live_ai (proves rule_fallback was not cached)
        call_counter["fail"] = False
        recovered_resp = test_client.post(
            "/api/v1/astronaut/onboard",
            files={"file": ("cv_new.pdf", fresh_pdf, "application/pdf")},
            data={"goal": "try_hard", "hours_per_week": "5_10"},
        )
        assert recovered_resp.status_code == 200
        assert recovered_resp.json()["astronaut_pass"]["telemetry"]["execution_mode"] == "live_ai"


def test_missing_astronaut_session_returns_structured_404(client: TestClient) -> None:
    """Missing astronaut ID returns structured 404 across all session-dependent endpoints."""
    missing_id = "00000000-0000-0000-0000-000000000000"

    responses = [
        client.get(f"/api/v1/astronaut/{missing_id}"),
        client.post(
            "/api/v1/match/recalculate",
            json={
                "astronaut_id": missing_id,
                "goal": "try_hard",
                "hours_per_week": "5_10",
            },
        ),
        client.post(
            "/api/v1/crews/crew_orion/join",
            json={"astronaut_id": missing_id, "note": "Xin gia nhập"},
        ),
        client.post(
            "/api/v1/reviews",
            json={
                "astronaut_id": missing_id,
                "deadline_score": 5,
                "contribution_score": 5,
                "communication_score": 5,
            },
        ),
    ]

    for resp in responses:
        assert resp.status_code == 404
        body = resp.json()
        assert body["error_code"] == "ASTRONAUT_SESSION_NOT_FOUND"
        assert "Phiên Phi hành gia đã hết hạn" in body["message"]
