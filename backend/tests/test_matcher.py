"""Unit tests for deterministic complementary crew and mission matching."""

from __future__ import annotations

from app.schemas.models import (
    AstronautPass,
    GoalType,
    RoleType,
    SeedCrew,
    TimeBand,
    UsageTelemetry,
)
from app.services.matcher import match_crews, match_missions
from app.services.trust_engine import compute_trust_breakdown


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
    assert best.fills_open_seat is True
    assert best.matched_seat_role == "BA"
    assert best.score_breakdown["mismatch_penalty_applied"] == 0.0

    assert redundant.fills_open_seat is False
    assert redundant.matched_seat_role is None
    assert redundant.score_breakdown["mismatch_penalty_applied"] == 1.0
    assert best.match_percent - redundant.match_percent >= 40


def test_launch_ready_last_seat_boost() -> None:
    """A crew missing only 1 seat matching the user receives the +0.03 launch-ready boost."""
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
    assert ranked[0].crew_id == "crew_last_seat"
    assert ranked[0].is_last_seat_to_launch is True
    assert ranked[0].score_breakdown["launch_ready_boost"] == 0.03
    assert ranked[1].is_last_seat_to_launch is False
    assert ranked[0].match_percent > ranked[1].match_percent


def test_time_and_goal_reactivity() -> None:
    """Changing hours_per_week or goal alters match scores and re-ranks seed crews immediately."""
    astronaut_try_5_10 = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="5_10")
    astronaut_try_gt10 = _make_astronaut(primary_role="BA", goal="try_hard", hours_per_week="gt10")
    astronaut_explore_lt5 = _make_astronaut(primary_role="BA", goal="explore", hours_per_week="lt5")

    orion_5_10 = next(c for c in match_crews(astronaut_try_5_10) if c.crew_id == "crew_orion")
    orion_gt10 = next(c for c in match_crews(astronaut_try_gt10) if c.crew_id == "crew_orion")
    assert orion_5_10.match_percent > orion_gt10.match_percent
    assert (
        orion_5_10.score_breakdown["commitment_alignment"]
        > orion_gt10.score_breakdown["commitment_alignment"]
    )

    top_try = match_crews(astronaut_try_5_10)[0]
    top_explore = match_crews(astronaut_explore_lt5)[0]
    assert top_try.crew_id == "crew_orion"
    assert top_explore.crew_id == "crew_verdant_spark"


def test_mission_match_scoring_and_vietnamese_explanations() -> None:
    """Verify mission matching produces sorted scores and Vietnamese explanations."""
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
        assert 0 <= mission.match_percent <= 99
        assert "Phát huy thế mạnh" in mission.explanation
        assert set(mission.score_breakdown.keys()) == {
            "skill_relevance",
            "commitment_fit",
            "level_fit",
        }
