"""Strict Pydantic v2 contracts for Hustlyspace API and Gemini structured output."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

GoalType = Literal["try_hard", "explore"]
TimeBand = Literal["lt5", "5_10", "gt10"]
RoleType = Literal["Dev", "Data", "BA", "Design"]
ExperienceLevel = Literal[
    "Freshman_Explorer",
    "Intermediate_Builder",
    "Competition_Ready",
    "Industry_Intern",
]
ExecutionMode = Literal[
    "live_ai",
    "live_ai_vision",
    "cached_sha256",
    "cached_sample",
    "rule_fallback",
]
BadgeTone = Literal["emerald", "cyan", "amber", "rose"]
JoinStatus = Literal["open", "requested", "joined"]
EvidenceLabel = Literal[
    "Mentioned/Coursework",
    "Academic/Personal Project",
    "Competition/Deployed",
    "Internship/Award",
]
LinkPlatform = Literal["github_gitlab", "linkedin", "portfolio", "edu_email", "other"]
LinkVerifyStatus = Literal[
    "verified_live",
    "broken_or_fake",
    "bot_protected_format_valid",
    "domain_matched_otp_pending",
    "unreachable_unverified",
    "skipped_test_mode",
]
ScarcityLevel = Literal["critical", "high", "balanced"]

ALL_ROLES: tuple[RoleType, ...] = ("Dev", "Data", "BA", "Design")

EVIDENCE_TIER_LABELS: dict[int, EvidenceLabel] = {
    1: "Mentioned/Coursework",
    2: "Academic/Personal Project",
    3: "Competition/Deployed",
    4: "Internship/Award",
}

EVIDENCE_TIER_SCORES: dict[int, float] = {
    1: 3.5,
    2: 6.0,
    3: 8.0,
    4: 9.5,
}


class SkillEvidence(BaseModel):
    """Single canonical skill grounded in CV evidence."""

    skill_key: str
    display_name: str
    axis: RoleType
    evidence_tier: int = Field(ge=1, le=4)
    evidence_label: EvidenceLabel
    radar_score: float = Field(ge=1.5, le=10.0)
    evidence_quote: str = Field(max_length=160)


class VerifiedLinkStatus(BaseModel):
    """Anti-spoofing verification result for a single link or academic domain."""

    url: str
    platform: LinkPlatform
    status: LinkVerifyStatus
    http_status: int | None = None
    points_awarded: int = Field(ge=0, le=20)


class TrustBreakdown(BaseModel):
    """Deterministic CV trust signals + live link checks + Bayesian-smoothed peer rating."""

    base: int = 40
    edu_email: int = Field(default=0, ge=0, le=20)
    github_or_gitlab: int = Field(default=0, ge=0, le=15)
    linkedin: int = Field(default=0, ge=0, le=15)
    portfolio: int = Field(default=0, ge=0, le=10)
    detected_links: list[str] = Field(default_factory=list)
    link_verifications: list[VerifiedLinkStatus] = Field(default_factory=list)
    base_trust_score: int = Field(ge=40, le=100)
    prior_rating: float = Field(ge=3.20, le=4.60)
    effective_rating: float = Field(ge=1.00, le=5.00)
    review_count: int = Field(default=0, ge=0)
    dropout_incidents: int = Field(default=0, ge=0)
    high_dropout_risk: bool = False
    badge_label: str
    badge_tone: BadgeTone

    @field_validator("edu_email")
    @classmethod
    def _validate_edu_email(cls, v: int) -> int:
        if v not in (0, 20):
            raise ValueError("edu_email must be 0 or 20")
        return v

    @model_validator(mode="after")
    def _sync_high_dropout_risk(self) -> TrustBreakdown:
        if self.dropout_incidents >= 2:
            self.high_dropout_risk = True
        return self


class UsageTelemetry(BaseModel):
    """Real execution mode, token usage, latency, and cache hit telemetry."""

    execution_mode: ExecutionMode
    model_name: str
    prompt_tokens: int = Field(default=0, ge=0)
    output_tokens: int = Field(default=0, ge=0)
    total_tokens: int = Field(default=0, ge=0)
    latency_ms: int = Field(default=0, ge=0)
    cache_hit: bool = False


class AstronautPass(BaseModel):
    """Canonical student profile and session identity."""

    astronaut_id: str
    display_name: str
    primary_role: RoleType
    secondary_roles: list[RoleType] = Field(default_factory=list)
    experience_level: ExperienceLevel
    summary_headline: str
    goal: GoalType
    hours_per_week: TimeBand
    radar_scores: dict[RoleType, float]
    skills: list[SkillEvidence] = Field(default_factory=list)
    ambiguities: list[str] = Field(default_factory=list)
    trust: TrustBreakdown
    telemetry: UsageTelemetry

    @field_validator("radar_scores")
    @classmethod
    def _validate_radar_scores(cls, v: dict[RoleType, float]) -> dict[RoleType, float]:
        missing = [role for role in ALL_ROLES if role not in v]
        if missing:
            raise ValueError(f"radar_scores missing required axes: {missing}")
        for role, score in v.items():
            if not (1.5 <= score <= 10.0):
                raise ValueError(f"radar_scores[{role}]={score} out of range [1.5, 10.0]")
        return v


class CrewScoreBreakdown(BaseModel):
    """3-criteria MCDA Weighted Sum Model (WSM) breakdown for crew matching (0..100)."""

    role_complement: float = Field(ge=0.0, le=100.0)
    goal_time_alignment: float = Field(ge=0.0, le=100.0)
    trust_score: float = Field(ge=0.0, le=100.0)


class MissionScoreBreakdown(BaseModel):
    """5-criteria MCDA Weighted Sum Model (WSM) breakdown for mission matching (0..100)."""

    skill_match: float = Field(ge=0.0, le=100.0)
    requirement_match: float = Field(ge=0.0, le=100.0)
    experience_match: float = Field(ge=0.0, le=100.0)
    timeline_match: float = Field(ge=0.0, le=100.0)
    category_match: float = Field(ge=0.0, le=100.0)


class MissionMatch(BaseModel):
    """Scored competition (planet) recommendation."""

    mission_id: str
    name: str
    planet_theme: str
    category: str
    deadline_label: str
    prize_pool_label: str
    intensity: TimeBand
    target_goal: GoalType
    difficulty_level: ExperienceLevel
    required_roles: list[RoleType]
    match_percent: int = Field(ge=0, le=100)
    score_breakdown: MissionScoreBreakdown
    explanation: str
    is_synthetic: bool = True


class CrewMatch(BaseModel):
    """Scored complementary team (spaceship) recommendation."""

    crew_id: str
    ship_name: str
    mission_id: str
    mission_name: str
    goal: GoalType
    hours_per_week: TimeBand
    max_seats: int = Field(ge=2, le=8)
    filled_roles: list[RoleType]
    open_seats: list[RoleType]
    avg_crew_trust: float = Field(ge=1.0, le=5.0)
    match_percent: int = Field(ge=0, le=100)
    score_breakdown: CrewScoreBreakdown
    fills_open_seat: bool
    matched_seat_role: RoleType | None = None
    is_last_seat_to_launch: bool
    join_status: JoinStatus = "open"
    explanation: str
    ripple_impact_note: str = ""
    is_synthetic: bool = True


class OnboardResponse(BaseModel):
    """Unified response for onboarding, session retrieval, and recalculation."""

    astronaut_pass: AstronautPass
    top_missions: list[MissionMatch]
    top_crews: list[CrewMatch]
    all_crews_count: int
    all_missions_count: int


class RecalculateRequest(BaseModel):
    """Zero-token real-time filter and human-in-the-loop override request."""

    astronaut_id: str
    goal: GoalType
    hours_per_week: TimeBand
    primary_role: RoleType | None = None
    radar_scores: dict[RoleType, float] | None = None

    @field_validator("radar_scores")
    @classmethod
    def _validate_optional_radar_scores(
        cls, v: dict[RoleType, float] | None
    ) -> dict[RoleType, float] | None:
        if v is None:
            return None
        for role, score in v.items():
            if not (1.5 <= score <= 10.0):
                raise ValueError(f"radar_scores[{role}]={score} out of range [1.5, 10.0]")
        return v


class JoinCrewRequest(BaseModel):
    """Session-scoped join request payload."""

    astronaut_id: str
    note: str = Field(default="", max_length=500)


class JoinCrewResponse(BaseModel):
    """Updated crew card and confirmation message after joining."""

    crew: CrewMatch
    message: str


class PeerReviewRequest(BaseModel):
    """Post-competition peer review submission."""

    astronaut_id: str
    reviewer_name: str = Field(default="Anonymous Crewmate", min_length=1, max_length=100)
    mission_name: str = Field(default="AI Impact Challenge 2026", min_length=1, max_length=120)
    deadline_score: int = Field(ge=1, le=5)
    contribution_score: int = Field(ge=1, le=5)
    communication_score: int = Field(ge=1, le=5)
    dropped_out: bool = False
    comment: str = Field(default="", max_length=500)


class PeerReviewItem(BaseModel):
    """Persisted peer review record."""

    review_id: str
    astronaut_id: str
    reviewer_name: str
    mission_name: str
    deadline_score: int = Field(ge=1, le=5)
    contribution_score: int = Field(ge=1, le=5)
    communication_score: int = Field(ge=1, le=5)
    weighted_score: float = Field(ge=1.0, le=5.0)
    dropped_out: bool
    comment: str
    created_at: str


class PeerReviewResponse(BaseModel):
    """Response returned after adding a peer review."""

    review: PeerReviewItem
    updated_trust: TrustBreakdown
    updated_top_crews: list[CrewMatch]
    review_history: list[PeerReviewItem]
    privacy_policy_note: str


class ReviewHistoryResponse(BaseModel):
    """Response returned for GET /api/v1/reviews/{astronaut_id}."""

    astronaut_id: str
    trust: TrustBreakdown
    review_history: list[PeerReviewItem]
    privacy_policy_note: str


class SampleCVOption(BaseModel):
    """Metadata for 1-click sample CV onboarding."""

    sample_id: str
    label: str
    role: RoleType
    short_bio: str


class HealthResponse(BaseModel):
    """Health check contract."""

    status: Literal["ok"] = "ok"
    ai_configured: bool
    gemini_model: str
    db_status: Literal["ok", "error"]


class RootResponse(BaseModel):
    """Root API directory response."""

    service: str
    docs: str
    health: str


class RoleDemandItem(BaseModel):
    """Per-role supply/demand scarcity telemetry for competition organizers."""

    role: RoleType
    open_seats_count: int = Field(ge=0)
    onboarded_astronauts_count: int = Field(ge=0)
    net_gap: int
    scarcity_level: ScarcityLevel


class LaunchReadyShipItem(BaseModel):
    """Ship that is exactly 1 seat away from full launch readiness."""

    crew_id: str
    ship_name: str
    mission_name: str
    missing_role: RoleType
    avg_crew_trust: float = Field(ge=1.0, le=5.0)


class OrganizerFleetRadarResponse(BaseModel):
    """Zero-LLM fleet intelligence dashboard payload for competition organizers."""

    total_missions: int = Field(ge=0)
    total_ships: int = Field(ge=0)
    launch_ready_ships_count: int = Field(ge=0)
    total_open_seats: int = Field(ge=0)
    role_demand: list[RoleDemandItem]
    bottleneck_role: RoleType
    launch_ready_ships: list[LaunchReadyShipItem]
    recommended_organizer_action: str
    is_synthetic: bool = True


# --- Internal Gemini Structured Output Contracts ---


class GeminiSkillItem(BaseModel):
    """Flat skill schema returned by Gemini structured output."""

    skill_key: str
    display_name: str
    axis: RoleType
    evidence_tier: int
    evidence_quote: str


class GeminiCVPayload(BaseModel):
    """Flat structured output payload returned by Gemini single-shot extraction."""

    display_name: str
    primary_role: RoleType
    secondary_roles: list[RoleType]
    experience_level: ExperienceLevel
    summary_headline: str
    skills: list[GeminiSkillItem]
    ambiguities: list[str]


# --- Internal Seed Data Contracts ---


class SeedMission(BaseModel):
    """Synthetic student competition (planet)."""

    mission_id: str
    name: str
    planet_theme: str
    category: str
    deadline_label: str
    prize_pool_label: str
    intensity: TimeBand
    target_goal: GoalType
    difficulty_level: ExperienceLevel
    required_roles: list[RoleType]
    is_synthetic: bool = True


class SeedCrew(BaseModel):
    """Synthetic student team (spaceship)."""

    crew_id: str
    ship_name: str
    mission_id: str
    mission_name: str
    goal: GoalType
    hours_per_week: TimeBand
    max_seats: int
    filled_roles: list[RoleType]
    open_seats: list[RoleType]
    avg_crew_trust: float
    is_synthetic: bool = True


class SampleCVProfile(BaseModel):
    """Pre-cached sample astronaut profile for 1-click onboarding."""

    sample_id: str
    label: str
    short_bio: str
    display_name: str
    primary_role: RoleType
    secondary_roles: list[RoleType]
    experience_level: ExperienceLevel
    summary_headline: str
    skills: list[SkillEvidence]
    ambiguities: list[str]
    edu_email: int
    github_or_gitlab: int
    linkedin: int
    portfolio: int
    detected_links: list[str]
