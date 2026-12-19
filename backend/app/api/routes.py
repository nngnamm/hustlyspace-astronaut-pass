"""Versioned API v1 routes for Hustlyspace Astronaut Pass & Mission Radar."""

from __future__ import annotations

import asyncio
import time
from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile

from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter, extract_client_ip
from app.data.seed import CREW_BY_ID, SAMPLE_CVS, SEED_CREWS, SEED_MISSIONS, list_sample_options
from app.db.database import Database
from app.schemas.models import (
    ALL_ROLES,
    AstronautPass,
    GoalType,
    HealthResponse,
    JoinCrewRequest,
    JoinCrewResponse,
    JoinStatus,
    OnboardResponse,
    OrganizerFleetRadarResponse,
    PeerReviewItem,
    PeerReviewRequest,
    PeerReviewResponse,
    RecalculateRequest,
    ReviewHistoryResponse,
    RoleType,
    SampleCVOption,
    TimeBand,
    UsageTelemetry,
)
from app.services.cv_extractor import compute_radar_scores, cv_cache_key, extract_cv_profile
from app.services.link_verifier import verify_trust_signals
from app.services.matcher import (
    build_organizer_fleet_radar,
    match_crews,
    match_missions,
    match_single_crew,
)
from app.services.pdf_processor import process_pdf
from app.services.trust_engine import (
    PRIVACY_POLICY_NOTE,
    compute_review_weighted_score,
    compute_trust_breakdown,
    recompute_trust_from_existing,
)

router = APIRouter(prefix="/api/v1", tags=["Hustlyspace API v1"])


class AstronautSessionNotFoundError(Exception):
    """Raised when an astronaut session ID cannot be found (e.g. after container restart)."""


class RateLimitExceededError(Exception):
    """Raised when live Gemini AI calls exceed the sliding-window rate limit."""

    def __init__(self, retry_after: int, message: str) -> None:
        super().__init__(message)
        self.retry_after = retry_after
        self.message = message


def _get_db(request: Request) -> Database:
    return request.app.state.db


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


def _get_rate_limiter(request: Request) -> SlidingWindowRateLimiter:
    return request.app.state.rate_limiter


def _build_onboard_response(
    astronaut_pass: AstronautPass,
    db: Database,
) -> OnboardResponse:
    join_requests = db.get_join_requests_for_astronaut(astronaut_pass.astronaut_id)
    top_missions = match_missions(astronaut_pass)[:3]
    top_crews = match_crews(astronaut_pass, join_requests=join_requests)[:3]
    return OnboardResponse(
        astronaut_pass=astronaut_pass,
        top_missions=top_missions,
        top_crews=top_crews,
        all_crews_count=len(SEED_CREWS),
        all_missions_count=len(SEED_MISSIONS),
    )


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request) -> HealthResponse:
    """Return service health, Gemini configuration state, and SQLite status."""
    settings = _get_settings(request)
    db = _get_db(request)
    db_ok = db.check_health()
    return HealthResponse(
        status="ok",
        ai_configured=settings.ai_configured,
        gemini_model=settings.gemini_model,
        db_status="ok" if db_ok else "error",
    )


@router.get("/samples", response_model=list[SampleCVOption])
def get_sample_cvs() -> list[SampleCVOption]:
    """Return the 3 pre-cached sample CVs for 1-click onboarding."""
    return list_sample_options()


@router.get("/organizer/fleet-radar", response_model=OrganizerFleetRadarResponse)
def get_organizer_fleet_radar(request: Request) -> OrganizerFleetRadarResponse:
    """Return zero-LLM fleet scarcity intelligence, bottlenecks, and launch-ready ships."""
    db = _get_db(request)
    onboarded_counts = db.count_astronauts_by_primary_role()
    return build_organizer_fleet_radar(onboarded_role_counts=onboarded_counts)


@router.post("/astronaut/onboard", response_model=OnboardResponse)
async def onboard_astronaut(
    request: Request,
    file: Annotated[UploadFile | None, File()] = None,
    sample_id: Annotated[str | None, Form()] = None,
    goal: Annotated[GoalType, Form()] = "try_hard",
    hours_per_week: Annotated[TimeBand, Form()] = "5_10",
) -> OnboardResponse:
    """Onboard an astronaut via PDF upload or 1-click sample CV and return top recommendations."""
    started = time.perf_counter()
    clean_sample_id = sample_id.strip() if sample_id else ""

    if file is None and not clean_sample_id:
        raise HTTPException(
            status_code=422,
            detail=(
                "Vui lòng tải lên file CV (PDF) hoặc chọn một sample_id "
                "/ Provide either a PDF file or a sample_id."
            ),
        )

    db = _get_db(request)
    settings = _get_settings(request)
    astronaut_id = str(uuid4())

    if file is not None:
        pdf_bytes = await file.read()
        processed = process_pdf(pdf_bytes, max_pdf_bytes=settings.max_pdf_bytes)

        # Rate-limit ONLY cache-missing live Gemini AI calls
        cached_entry = db.get_cv_cache(cv_cache_key(processed.file_hash))
        has_live_cache = (
            cached_entry is not None
            and cached_entry.get("source_mode") in ("live_ai", "live_ai_vision")
        )
        if settings.ai_configured and not has_live_cache and not settings.disable_rate_limit:
            limiter = _get_rate_limiter(request)
            client_ip = extract_client_ip(request)
            allowed, retry_after = limiter.check_and_consume(client_ip)
            if not allowed:
                raise RateLimitExceededError(
                    retry_after=retry_after,
                    message=(
                        f"Bạn đã vượt quá giới hạn {settings.rate_limit_live_ai_per_hour} lượt "
                        f"phân tích CV bằng AI trực tiếp mỗi giờ. Vui lòng thử lại sau "
                        f"{retry_after} giây hoặc chọn CV mẫu."
                    ),
                )

        extracted, link_outcome = await asyncio.gather(
            asyncio.to_thread(extract_cv_profile, processed, db, settings),
            verify_trust_signals(
                detected_links=processed.detected_links,
                detected_emails=processed.detected_emails,
                skip_live_check=settings.skip_live_link_check,
                timeout_sec=settings.link_verify_timeout_sec,
            ),
        )

        combined_ambiguities = list(extracted.ambiguities)
        for warning in link_outcome.ambiguities:
            if warning not in combined_ambiguities:
                combined_ambiguities.append(warning)

        verified_signals = link_outcome.trust_signals
        trust = compute_trust_breakdown(
            edu_email=verified_signals.edu_email,
            github_or_gitlab=verified_signals.github_or_gitlab,
            linkedin=verified_signals.linkedin,
            portfolio=verified_signals.portfolio,
            detected_links=verified_signals.detected_links,
            reviews=[],
            link_verifications=link_outcome.link_verifications,
        )
        astronaut_pass = AstronautPass(
            astronaut_id=astronaut_id,
            display_name=extracted.display_name,
            primary_role=extracted.primary_role,
            secondary_roles=extracted.secondary_roles,
            experience_level=extracted.experience_level,
            summary_headline=extracted.summary_headline,
            goal=goal,
            hours_per_week=hours_per_week,
            radar_scores=extracted.radar_scores,
            skills=extracted.skills,
            ambiguities=combined_ambiguities,
            trust=trust,
            telemetry=extracted.telemetry,
        )
    else:
        sample = SAMPLE_CVS.get(clean_sample_id)
        if sample is None:
            raise HTTPException(
                status_code=404,
                detail=f"Không tìm thấy sample_id '{clean_sample_id}'.",
            )
        radar_scores = compute_radar_scores(sample.skills)
        trust = compute_trust_breakdown(
            edu_email=sample.edu_email,
            github_or_gitlab=sample.github_or_gitlab,
            linkedin=sample.linkedin,
            portfolio=sample.portfolio,
            detected_links=sample.detected_links,
            reviews=[],
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        telemetry = UsageTelemetry(
            execution_mode="cached_sample",
            model_name="sample-cv-preset",
            prompt_tokens=0,
            output_tokens=0,
            total_tokens=0,
            latency_ms=elapsed_ms,
            cache_hit=True,
        )
        astronaut_pass = AstronautPass(
            astronaut_id=astronaut_id,
            display_name=sample.display_name,
            primary_role=sample.primary_role,
            secondary_roles=list(sample.secondary_roles),
            experience_level=sample.experience_level,
            summary_headline=sample.summary_headline,
            goal=goal,
            hours_per_week=hours_per_week,
            radar_scores=radar_scores,
            skills=list(sample.skills),
            ambiguities=list(sample.ambiguities),
            trust=trust,
            telemetry=telemetry,
        )

    db.save_astronaut(astronaut_pass)
    return _build_onboard_response(astronaut_pass, db=db)


@router.get("/astronaut/{astronaut_id}", response_model=OnboardResponse)
def get_astronaut(astronaut_id: str, request: Request) -> OnboardResponse:
    """Retrieve persisted AstronautPass with current trust score and session-scoped joins."""
    db = _get_db(request)
    astronaut_pass = db.get_astronaut(astronaut_id)
    if astronaut_pass is None:
        raise AstronautSessionNotFoundError()
    return _build_onboard_response(astronaut_pass, db=db)


@router.post("/match/recalculate", response_model=OnboardResponse)
def recalculate_matches(payload: RecalculateRequest, request: Request) -> OnboardResponse:
    """Update filters or human-in-the-loop role/radar overrides and re-rank with 0 LLM tokens."""
    started = time.perf_counter()
    db = _get_db(request)
    astronaut = db.get_astronaut(payload.astronaut_id)
    if astronaut is None:
        raise AstronautSessionNotFoundError()

    new_primary: RoleType = payload.primary_role or astronaut.primary_role
    new_secondary = [r for r in astronaut.secondary_roles if r != new_primary]
    if (
        payload.primary_role is not None
        and payload.primary_role != astronaut.primary_role
        and astronaut.primary_role not in new_secondary
        and astronaut.radar_scores.get(astronaut.primary_role, 1.5) >= 6.0
    ):
        new_secondary = [astronaut.primary_role, *new_secondary][:2]

    merged_radar: dict[RoleType, float] = dict(astronaut.radar_scores)
    if payload.radar_scores is not None:
        for role in ALL_ROLES:
            if role in payload.radar_scores:
                merged_radar[role] = round(float(payload.radar_scores[role]), 1)

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    zero_token_telemetry = UsageTelemetry(
        execution_mode=astronaut.telemetry.execution_mode,
        model_name=astronaut.telemetry.model_name,
        prompt_tokens=0,
        output_tokens=0,
        total_tokens=0,
        latency_ms=elapsed_ms,
        cache_hit=True,
    )

    updated_pass = astronaut.model_copy(
        update={
            "goal": payload.goal,
            "hours_per_week": payload.hours_per_week,
            "primary_role": new_primary,
            "secondary_roles": new_secondary,
            "radar_scores": merged_radar,
            "telemetry": zero_token_telemetry,
        }
    )
    db.save_astronaut(updated_pass)
    return _build_onboard_response(updated_pass, db=db)


@router.post("/crews/{crew_id}/join", response_model=JoinCrewResponse)
def join_crew(crew_id: str, payload: JoinCrewRequest, request: Request) -> JoinCrewResponse:
    """Record a session-scoped crew join request and return updated open seats for this session."""
    crew = CREW_BY_ID.get(crew_id)
    if crew is None:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy phi thuyền '{crew_id}'.")

    db = _get_db(request)
    astronaut = db.get_astronaut(payload.astronaut_id)
    if astronaut is None:
        raise AstronautSessionNotFoundError()

    base_match = match_single_crew(astronaut, crew, join_requests={})
    if base_match.fills_open_seat and base_match.matched_seat_role is not None:
        join_status: JoinStatus = "joined"
        matched_role: RoleType | None = base_match.matched_seat_role
        if base_match.is_last_seat_to_launch:
            message = (
                f"Đã xác nhận ghế {matched_role} cuối cùng trên {crew.ship_name} — "
                f"phi hành đoàn đủ {crew.max_seats}/{crew.max_seats} sẵn sàng cất cánh!"
            )
        else:
            message = f"Đã giữ chỗ vai trò {matched_role} thành công trên {crew.ship_name}."
    else:
        join_status = "requested"
        matched_role = None
        message = (
            f"Đã gửi yêu cầu gia nhập tới đội trưởng {crew.ship_name} để xem xét mở ghế phù hợp."
        )

    db.upsert_join_request(
        astronaut_id=payload.astronaut_id,
        crew_id=crew_id,
        status=join_status,
        matched_role=matched_role,
        note=payload.note,
    )

    session_joins = db.get_join_requests_for_astronaut(payload.astronaut_id)
    updated_crew = match_single_crew(astronaut, crew, join_requests=session_joins)
    return JoinCrewResponse(crew=updated_crew, message=message)


@router.post("/reviews", response_model=PeerReviewResponse)
def submit_peer_review(payload: PeerReviewRequest, request: Request) -> PeerReviewResponse:
    """Persist peer review, recompute Bayesian trust score & badge, and re-rank top crews."""
    db = _get_db(request)
    astronaut = db.get_astronaut(payload.astronaut_id)
    if astronaut is None:
        raise AstronautSessionNotFoundError()

    weighted_score = compute_review_weighted_score(
        deadline_score=payload.deadline_score,
        contribution_score=payload.contribution_score,
        communication_score=payload.communication_score,
    )
    review_item = PeerReviewItem(
        review_id=str(uuid4()),
        astronaut_id=payload.astronaut_id,
        reviewer_name=payload.reviewer_name,
        mission_name=payload.mission_name,
        deadline_score=payload.deadline_score,
        contribution_score=payload.contribution_score,
        communication_score=payload.communication_score,
        weighted_score=weighted_score,
        dropped_out=payload.dropped_out,
        comment=payload.comment,
        created_at=datetime.now(UTC).isoformat(),
    )
    db.insert_peer_review(review_item)

    review_history = db.get_peer_reviews(payload.astronaut_id)
    updated_trust = recompute_trust_from_existing(astronaut.trust, review_history)
    updated_pass = astronaut.model_copy(update={"trust": updated_trust})
    db.save_astronaut(updated_pass)

    join_requests = db.get_join_requests_for_astronaut(payload.astronaut_id)
    updated_top_crews = match_crews(updated_pass, join_requests=join_requests)[:3]

    return PeerReviewResponse(
        review=review_item,
        updated_trust=updated_trust,
        updated_top_crews=updated_top_crews,
        review_history=review_history,
        privacy_policy_note=PRIVACY_POLICY_NOTE,
    )


@router.get("/reviews/{astronaut_id}", response_model=ReviewHistoryResponse)
def get_peer_reviews(astronaut_id: str, request: Request) -> ReviewHistoryResponse:
    """Return peer review history and current Bayesian trust breakdown for an astronaut."""
    db = _get_db(request)
    astronaut = db.get_astronaut(astronaut_id)
    if astronaut is None:
        raise AstronautSessionNotFoundError()

    review_history = db.get_peer_reviews(astronaut_id)
    return ReviewHistoryResponse(
        astronaut_id=astronaut_id,
        trust=astronaut.trust,
        review_history=review_history,
        privacy_policy_note=PRIVACY_POLICY_NOTE,
    )
