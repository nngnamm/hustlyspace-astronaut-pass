"""Unit tests for deterministic complementary crew and mission matching."""

from __future__ import annotations

from app.data.seed import CREW_BY_ID
from app.schemas.models import (
    AstronautPass,
    CrewScoreBreakdown,
    GoalType,
    MissionScoreBreakdown,
    PeerReviewItem,
    RoleType,
    SeedCrew,
    SeedMission,
    TimeBand,
    UsageTelemetry,
)
from app.services.matcher import match_crews, match_missions, score_crew, score_mission
from app.services.trust_engine import compute_trust_breakdown, recompute_trust_from_existing


def _assert_crew_mcda_invariant(match_percent: int, breakdown: CrewScoreBreakdown) -> None:
    """Verify 0..100 bounds and exact 3-criteria Crew WSM equation (40/35/25)."""
    assert 0 <= match_percent <= 100
    assert isinstance(breakdown, CrewScoreBreakdown)
    for value in (
        breakdown.role_complement,
        breakdown.goal_time_alignment,
        breakdown.trust_score,
    ):
        assert 0.0 <= value <= 100.0
    expected = round(
        0.40 * breakdown.role_complement
        + 0.35 * breakdown.goal_time_alignment
        + 0.25 * breakdown.trust_score
    )
    assert match_percent == expected


def _assert_mission_mcda_invariant(
    match_percent: int,
    breakdown: MissionScoreBreakdown,
) -> None:
    """Verify 0..100 bounds and exact 5-criteria Mission WSM equation (35/25/20/10/10)."""
    assert 0 <= match_percent <= 100
    assert isinstance(breakdown, MissionScoreBreakdown)
    for value in (
        breakdown.skill_match,
        breakdown.requirement_match,
        breakdown.experience_match,
        breakdown.timeline_match,
        breakdown.category_match,
    ):
        assert 0.0 <= value <= 100.0
    expected = round(
        0.35 * breakdown.skill_match
        + 0.25 * breakdown.requirement_match
        + 0.20 * breakdown.experience_match
        + 0.10 * breakdown.timeline_match
        + 0.10 * breakdown.category_match
    )
    assert match_percent == expected


def _make_astronaut(
    primary_role: RoleType = "BA",
    secondary_roles: list[RoleType] | None = None,
    radar_scores: dict[RoleType, float] | None = None,
    goal: GoalType = "try_hard",
    hours_per_week: TimeBand = "5_10",
) -> AstronautPass:
    trust = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=15,
        linkedin=15,
        portfolio=0,
        detected_links=["https://github.com/student", "hust.edu.vn"],
    )
    return AstronautPass(
        astronaut_id="test-astronaut-001",
        display_name="Nguyễn Test",
        primary_role=primary_role,
        secondary_roles=secondary_roles or [],
        experience_level="Competition_Ready",
        summary_headline="Hồ sơ kiểm thử bộ khớp đội.",
        goal=goal,
        hours_per_week=hours_per_week,
        radar_scores=radar_scores or {"Dev": 2.0, "Data": 2.5, "BA": 8.5, "Design": 2.0},
        skills=[],
        ambiguities=[],
        trust=trust,
        telemetry=UsageTelemetry(
            execution_mode="cached_sample",
            model_name="sample-cv-preset",
            prompt_tokens=0,
            output_tokens=0,
            total_tokens=0,
            latency_ms=1,
            cache_hit=True,
        ),
    )


def test_complementary_open_seat_ranks_above_redundant_crew() -> None:
    """For a BA user, [Dev, Dev] needing [BA] must rank far above [BA, BA] needing [Dev]."""
    astronaut = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="5_10")
    crews = [
        SeedCrew(
            crew_id="crew_redundant_ba",
            ship_name="Tàu Redundant",
            mission_id="m1",
            mission_name="HACK@HUSTLY AI Sprint",
            goal="try_hard",
            hours_per_week="5_10",
            max_seats=4,
            filled_roles=["BA", "BA"],
            open_seats=["Dev", "Data"],
            avg_crew_trust=4.9,
        ),
        SeedCrew(
            crew_id="crew_needs_ba",
            ship_name="Tàu Complementary",
            mission_id="m1",
            mission_name="HACK@HUSTLY AI Sprint",
            goal="try_hard",
            hours_per_week="5_10",
            max_seats=4,
            filled_roles=["Dev", "Dev"],
            open_seats=["BA", "Design"],
            avg_crew_trust=4.5,
        ),
    ]

    ranked = match_crews(astronaut, crews=crews)
    assert [c.crew_id for c in ranked] == ["crew_needs_ba", "crew_redundant_ba"]

    best, redundant = ranked[0], ranked[1]
    _assert_crew_mcda_invariant(best.match_percent, best.score_breakdown)
    _assert_crew_mcda_invariant(redundant.match_percent, redundant.score_breakdown)
    assert best.fills_open_seat is True
    assert best.matched_seat_role == "BA"
    assert redundant.fills_open_seat is False
    assert redundant.matched_seat_role is None
    assert best.score_breakdown.role_complement > 90.0
    assert redundant.score_breakdown.role_complement <= 20.0
    assert best.match_percent - redundant.match_percent >= 30


def test_launch_ready_last_seat_boost() -> None:
    """A crew missing only 1 seat matching the user receives the +0.06 boost inside role_comp."""
    astronaut = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="5_10")
    crews = [
        SeedCrew(
            crew_id="crew_two_seats",
            ship_name="Tàu Hai Ghế",
            mission_id="m1",
            mission_name="HACK@HUSTLY AI Sprint",
            goal="try_hard",
            hours_per_week="5_10",
            max_seats=4,
            filled_roles=["Dev", "Design"],
            open_seats=["BA", "Data"],
            avg_crew_trust=4.6,
        ),
        SeedCrew(
            crew_id="crew_last_seat",
            ship_name="Tàu Cuối Ghế",
            mission_id="m1",
            mission_name="HACK@HUSTLY AI Sprint",
            goal="try_hard",
            hours_per_week="5_10",
            max_seats=4,
            filled_roles=["Dev", "Dev", "Design"],
            open_seats=["BA"],
            avg_crew_trust=4.6,
        ),
    ]

    ranked = match_crews(astronaut, crews=crews)
    _assert_crew_mcda_invariant(ranked[0].match_percent, ranked[0].score_breakdown)
    _assert_crew_mcda_invariant(ranked[1].match_percent, ranked[1].score_breakdown)
    assert ranked[0].crew_id == "crew_last_seat"
    assert ranked[0].is_last_seat_to_launch is True
    assert ranked[1].is_last_seat_to_launch is False
    assert ranked[0].score_breakdown.role_complement > ranked[1].score_breakdown.role_complement
    assert ranked[0].match_percent > ranked[1].match_percent


def test_time_and_goal_reactivity() -> None:
    """Changing hours_per_week or goal alters match scores and re-ranks seed crews immediately."""
    astronaut_try_5_10 = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="5_10")
    astronaut_try_gt10 = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="gt10")
    astronaut_explore_lt5 = _make_astronaut(primary_role="BA", goal="explore", hours_per_week="lt5")

    ranked_try_5_10 = match_crews(astronaut_try_5_10)
    ranked_try_gt10 = match_crews(astronaut_try_gt10)
    ranked_explore_lt5 = match_crews(astronaut_explore_lt5)
    for crew in (*ranked_try_5_10, *ranked_try_gt10, *ranked_explore_lt5):
        _assert_crew_mcda_invariant(crew.match_percent, crew.score_breakdown)

    orion_5_10 = next(c for c in ranked_try_5_10 if c.crew_id == "crew_orion")
    orion_gt10 = next(c for c in ranked_try_gt10 if c.crew_id == "crew_orion")
    orion_explore = next(c for c in ranked_explore_lt5 if c.crew_id == "crew_orion")
    assert orion_5_10.match_percent > orion_gt10.match_percent > orion_explore.match_percent
    assert (
        orion_5_10.score_breakdown.goal_time_alignment
        > orion_gt10.score_breakdown.goal_time_alignment
        > orion_explore.score_breakdown.goal_time_alignment
    )

    assert ranked_try_5_10[0].crew_id == "crew_orion"
    assert ranked_explore_lt5[0].crew_id == "crew_verdant_spark"


def test_crew_trust_and_dropout_risk_impact() -> None:
    """Bayesian peer reviews lift trust_score while high_dropout_risk caps it at <= 15%."""
    base_astronaut = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="5_10")
    apollo = CREW_BY_ID["crew_apollo_hn"]

    baseline = score_crew(base_astronaut, apollo)
    _assert_crew_mcda_invariant(baseline.match_percent, baseline.score_breakdown)

    five_star = PeerReviewItem(
        review_id="r1",
        astronaut_id=base_astronaut.astronaut_id,
        reviewer_name="Captain A",
        mission_name="HACK@HUSTLY AI Sprint",
        deadline_score=5,
        contribution_score=5,
        communication_score=5,
        weighted_score=5.0,
        dropped_out=False,
        comment="Xuất sắc",
        created_at="2026-01-01T00:00:00Z",
    )
    lifted_trust = recompute_trust_from_existing(base_astronaut.trust, [five_star])
    lifted_astronaut = base_astronaut.model_copy(update={"trust": lifted_trust})
    lifted = score_crew(lifted_astronaut, apollo)
    _assert_crew_mcda_invariant(lifted.match_percent, lifted.score_breakdown)
    assert lifted.score_breakdown.trust_score > baseline.score_breakdown.trust_score

    dropouts = [
        PeerReviewItem(
            review_id=f"d{i}",
            astronaut_id=base_astronaut.astronaut_id,
            reviewer_name=f"Peer {i}",
            mission_name="HACK@HUSTLY AI Sprint",
            deadline_score=2,
            contribution_score=2,
            communication_score=2,
            weighted_score=2.0,
            dropped_out=True,
            comment="Rời đội",
            created_at="2026-01-02T00:00:00Z",
        )
        for i in range(2)
    ]
    risk_trust = recompute_trust_from_existing(base_astronaut.trust, dropouts)
    assert risk_trust.high_dropout_risk is True
    risk_astronaut = base_astronaut.model_copy(update={"trust": risk_trust})
    risky = score_crew(risk_astronaut, apollo)
    _assert_crew_mcda_invariant(risky.match_percent, risky.score_breakdown)
    assert risky.score_breakdown.trust_score <= 15.0
    assert baseline.match_percent - risky.match_percent >= 15


def test_mission_match_scoring_and_vietnamese_explanations() -> None:
    """Verify 5-criteria MCDA mission matching formula, bounds, and Vietnamese explanations."""
    astronaut = _make_astronaut(
        primary_role="Data",
        radar_scores={"Dev": 6.0, "Data": 9.0, "BA": 3.5, "Design": 1.5},
        goal="try_hard",
        hours_per_week="gt10",
    )
    missions = match_missions(astronaut)
    assert len(missions) == 6
    assert missions == sorted(missions, key=lambda m: -m.match_percent)
    for mission in missions:
        _assert_mission_mcda_invariant(mission.match_percent, mission.score_breakdown)
        assert "Nổi bật ở" in mission.explanation
        assert "Phát huy thế mạnh" in mission.explanation


def test_score_mission_mcda_edge_cases() -> None:
    """Verify 100% perfect score, empty required_roles fallback, role tiers, and token safety."""
    perfect_astronaut = _make_astronaut(
        primary_role="Data",
        secondary_roles=["Dev"],
        radar_scores={"Dev": 10.0, "Data": 10.0, "BA": 10.0, "Design": 10.0},
        goal="try_hard",
        hours_per_week="gt10",
    )
    perfect_mission = SeedMission(
        mission_id="m_perfect",
        name="Perfect AI Sprint",
        planet_theme="Prime-1",
        category="AI / Data",
        deadline_label="Còn 10 ngày",
        prize_pool_label="50M",
        intensity="gt10",
        target_goal="try_hard",
        difficulty_level="Competition_Ready",
        required_roles=["Data", "Dev"],
    )
    perfect_res = score_mission(perfect_astronaut, perfect_mission)
    assert perfect_res.match_percent == 100
    assert perfect_res.score_breakdown == MissionScoreBreakdown(
        skill_match=100.0,
        requirement_match=100.0,
        experience_match=100.0,
        timeline_match=100.0,
        category_match=100.0,
    )

    # Empty required_roles falls back to primary_role radar score and 1.0 role fit
    open_mission = perfect_mission.model_copy(
        update={"mission_id": "m_open", "required_roles": []}
    )
    data_astronaut = _make_astronaut(
        primary_role="Data",
        secondary_roles=["Dev"],
        radar_scores={"Dev": 6.0, "Data": 8.0, "BA": 2.0, "Design": 1.5},
        goal="try_hard",
        hours_per_week="gt10",
    )
    open_res = score_mission(data_astronaut, open_mission)
    assert open_res.score_breakdown.skill_match == 80.0
    assert open_res.score_breakdown.requirement_match == 100.0

    # Role fit tiers: primary (100.0) > secondary (85.0) > unmatched (61.0)
    m_primary = perfect_mission.model_copy(update={"required_roles": ["Data"]})
    m_secondary = perfect_mission.model_copy(update={"required_roles": ["Dev"]})
    m_none = perfect_mission.model_copy(update={"required_roles": ["Design"]})
    assert score_mission(data_astronaut, m_primary).score_breakdown.requirement_match == 100.0
    assert score_mission(data_astronaut, m_secondary).score_breakdown.requirement_match == 85.0
    assert score_mission(data_astronaut, m_none).score_breakdown.requirement_match == 61.0

    # Token safety: "Sustainability & Startup" must NOT match "ai" substring -> BA domain only
    green_mission = perfect_mission.model_copy(
        update={
            "mission_id": "m_green",
            "category": "Sustainability & Startup",
            "required_roles": ["BA"],
        }
    )
    green_res = score_mission(data_astronaut, green_mission)
    # BA radar=2.0 (0.2), neither primary nor secondary in ["BA"] -> 0.65*0.2 + 0.35*0.2 = 0.2 -> 20
    assert green_res.score_breakdown.category_match == 20.0

    # Token safety: "Data Science & FinTech" must NOT match "tech" substring for a pure Dev user
    pure_dev = _make_astronaut(
        primary_role="Dev",
        secondary_roles=[],
        radar_scores={"Dev": 9.5, "Data": 2.0, "BA": 2.0, "Design": 1.5},
        goal="try_hard",
        hours_per_week="gt10",
    )
    fintech_mission = perfect_mission.model_copy(
        update={
            "mission_id": "m_fintech",
            "category": "Data Science & FinTech",
            "required_roles": ["Data", "BA"],
        }
    )
    fintech_res = score_mission(pure_dev, fintech_mission)
    assert fintech_res.score_breakdown.category_match == 20.0
