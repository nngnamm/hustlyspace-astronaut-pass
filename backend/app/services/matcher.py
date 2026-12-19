"""Deterministic Complementary Crew Match & Mission Match with Vietnamese NLG explanations."""

from __future__ import annotations

import re
from typing import Any

from app.data.seed import SEED_CREWS, SEED_MISSIONS
from app.schemas.models import (
    ALL_ROLES,
    AstronautPass,
    CrewMatch,
    CrewScoreBreakdown,
    ExperienceLevel,
    GoalType,
    JoinStatus,
    LaunchReadyShipItem,
    MissionMatch,
    MissionScoreBreakdown,
    OrganizerFleetRadarResponse,
    RoleDemandItem,
    RoleType,
    ScarcityLevel,
    SeedCrew,
    SeedMission,
    TimeBand,
)

TIME_BAND_INDEX: dict[TimeBand, int] = {"lt5": 0, "5_10": 1, "gt10": 2}
TIME_DISTANCE_SCORE: dict[int, float] = {0: 1.0, 1: 0.60, 2: 0.15}
CREW_TIME_DISTANCE_SCORE: dict[int, float] = {0: 1.0, 1: 0.60, 2: 0.20}

LEVEL_INDEX: dict[ExperienceLevel, int] = {
    "Freshman_Explorer": 0,
    "Intermediate_Builder": 1,
    "Competition_Ready": 2,
    "Industry_Intern": 3,
}
LEVEL_DISTANCE_SCORE: dict[int, float] = {0: 1.0, 1: 0.80, 2: 0.55, 3: 0.35}

GOAL_LABELS: dict[GoalType, str] = {
    "try_hard": "Try-hard",
    "explore": "Explore",
}

TIME_LABELS: dict[TimeBand, str] = {
    "lt5": "<5h/tuần",
    "5_10": "5–10h/tuần",
    "gt10": ">10h/tuần",
}

CATEGORY_DOMAIN_RULES: tuple[
    tuple[frozenset[str], tuple[RoleType, ...], frozenset[str]],
    ...,
] = (
    (
        frozenset({"ai", "data", "ml", "datathon", "analytics", "nlp", "llm", "science"}),
        ("Data",),
        frozenset(
            {
                "machine_learning",
                "nlp_llm",
                "deep_learning_cv",
                "data_analytics",
                "data_engineering",
                "sql_bi",
            }
        ),
    ),
    (
        frozenset(
            {
                "business",
                "case",
                "strategy",
                "fintech",
                "startup",
                "ideathon",
                "sustainability",
                "finance",
            }
        ),
        ("BA",),
        frozenset(
            {
                "business_analysis",
                "financial_modeling",
                "market_research",
                "product_strategy",
                "pitching_storytelling",
                "project_management",
            }
        ),
    ),
    (
        frozenset({"design", "ux", "ui", "product", "creative", "branding"}),
        ("Design",),
        frozenset(
            {
                "ui_ux_design",
                "prototyping_figma",
                "user_research",
                "graphic_branding",
                "motion_video",
                "product_strategy",
            }
        ),
    ),
    (
        frozenset(
            {
                "software",
                "cloud",
                "tech",
                "hackathon",
                "engineering",
                "opensource",
                "web",
                "mobile",
                "dev",
            }
        ),
        ("Dev",),
        frozenset(
            {
                "backend_api",
                "frontend_web",
                "devops_cloud",
                "system_architecture",
                "mobile_app",
                "embedded_iot",
            }
        ),
    ),
)


def _build_crew_explanation(
    astronaut: AstronautPass,
    crew: SeedCrew,
    fills_open_seat: bool,
    matched_seat_role: RoleType | None,
    is_last_seat_to_launch: bool,
    time_dist: int,
) -> str:
    """Build deterministic 1-sentence Vietnamese explanation grounded in actual match factors."""
    if is_last_seat_to_launch and matched_seat_role is not None:
        role_part = (
            f"Lấp đúng ghế trống {matched_seat_role} cuối cùng giúp {crew.ship_name} "
            f"đủ {crew.max_seats}/{crew.max_seats} sẵn sàng cất cánh"
        )
    elif fills_open_seat and matched_seat_role == astronaut.primary_role:
        role_part = (
            f"Khớp chính xác vai trò chủ lực {matched_seat_role} mà {crew.ship_name} đang tuyển"
        )
    elif fills_open_seat and matched_seat_role is not None:
        role_part = (
            f"Bổ sung hiệu quả ghế trống {matched_seat_role} dựa trên năng lực phụ của bạn"
        )
    else:
        needed = ", ".join(crew.open_seats) if crew.open_seats else "đã đủ ghế"
        role_part = (
            f"{crew.ship_name} hiện chưa mở ghế cho vai trò {astronaut.primary_role} "
            f"(đang cần {needed})"
        )

    goal_label = GOAL_LABELS[crew.goal]
    time_label = TIME_LABELS[crew.hours_per_week]
    if astronaut.goal == crew.goal and time_dist == 0:
        commit_part = f"Đồng bộ mục tiêu {goal_label} & quỹ {time_label}"
    elif astronaut.goal == crew.goal:
        commit_part = f"Cùng mục tiêu {goal_label} (phi thuyền hoạt động {time_label})"
    else:
        commit_part = f"Khác nhịp cam kết ({goal_label}, {time_label})"

    trust_part = f"Uy tín phi hành đoàn {crew.avg_crew_trust:.1f}★."
    return f"{role_part} • {commit_part} • {trust_part}"


def _compute_role_open_counts(crews: list[SeedCrew]) -> dict[RoleType, int]:
    """Compute total open seats per role across the fleet."""
    counts: dict[RoleType, int] = {role: 0 for role in ALL_ROLES}
    for crew in crews:
        for role in crew.open_seats:
            counts[role] += 1
    return counts


def _build_ripple_impact_note(
    crew: SeedCrew,
    base_open_seats: list[RoleType],
    fills_open_seat: bool,
    matched_seat_role: RoleType | None,
    is_last_seat_to_launch: bool,
    role_open_counts: dict[RoleType, int],
) -> str:
    """Build deterministic Vietnamese ripple-impact note reflecting launch readiness & scarcity."""
    if not fills_open_seat or matched_seat_role is None:
        return ""

    max_demand = max(role_open_counts.values(), default=0)
    role_demand = role_open_counts.get(matched_seat_role, 0)
    is_scarce = role_demand > 0 and role_demand >= max(1, max_demand - 1)

    if is_last_seat_to_launch:
        if is_scarce:
            return (
                f"Gia nhập ngay mở khóa +1 phi thuyền đủ điều kiện cất cánh ({crew.ship_name}) • "
                f"Vai trò {matched_seat_role} đang khan hiếm "
                f"({role_demand} ghế trống toàn hạm đội)."
            )
        return f"Gia nhập ngay mở khóa +1 phi thuyền đủ điều kiện cất cánh ({crew.ship_name})."

    remaining = max(1, len(base_open_seats) - 1)
    if is_scarce:
        return (
            f"Giữ ghế {matched_seat_role} (vai trò đang thiếu: {role_demand} ghế trống) "
            f"giúp {crew.ship_name} chỉ còn thiếu {remaining} thành viên nữa để cất cánh."
        )
    return (
        f"Giữ ghế {matched_seat_role} giúp {crew.ship_name} "
        f"chỉ còn thiếu {remaining} ghế nữa để cất cánh."
    )


def _crew_weighted_percent(breakdown: CrewScoreBreakdown) -> float:
    """Compute exact 3-criteria Crew MCDA Weighted Sum Model score in [0.0, 100.0]."""
    return (
        0.40 * breakdown.role_complement
        + 0.35 * breakdown.goal_time_alignment
        + 0.25 * breakdown.trust_score
    )


def _crew_raw_score(breakdown: CrewScoreBreakdown) -> float:
    """Return normalized Crew MCDA raw score in [0.0, 1.0]."""
    return _crew_weighted_percent(breakdown) / 100.0


def score_crew(
    astronaut: AstronautPass,
    crew: SeedCrew,
    join_requests: dict[str, dict[str, Any]] | None = None,
    role_open_counts: dict[RoleType, int] | None = None,
) -> CrewMatch:
    """Compute 3-criteria MCDA WSM crew match (40/35/25), then apply session join overlay."""
    base_open_seats = list(crew.open_seats)
    base_filled_roles = list(crew.filled_roles)

    fills_open_seat = False
    matched_seat_role: RoleType | None = None

    if astronaut.primary_role in base_open_seats:
        fills_open_seat = True
        matched_seat_role = astronaut.primary_role
    else:
        eligible_secondary = [
            role
            for role in base_open_seats
            if role in astronaut.secondary_roles or astronaut.radar_scores.get(role, 0.0) >= 6.0
        ]
        if eligible_secondary:
            best_role = max(
                eligible_secondary,
                key=lambda r: (
                    astronaut.radar_scores.get(r, 0.0),
                    1 if r in astronaut.secondary_roles else 0,
                ),
            )
            fills_open_seat = True
            matched_seat_role = best_role

    is_last_seat_to_launch = len(base_open_seats) == 1 and fills_open_seat

    # 1. Role Complement (0.40): open-seat role & skill fit + transparent last-seat boost
    if fills_open_seat and matched_seat_role is not None:
        role_base = 0.72 if matched_seat_role == astronaut.primary_role else 0.58
        skill_factor = min(
            1.0, max(0.0, astronaut.radar_scores.get(matched_seat_role, 1.5) / 10.0)
        )
        role_comp = min(1.0, role_base + 0.28 * skill_factor)
        if is_last_seat_to_launch:
            role_comp = min(1.0, role_comp + 0.06)
    else:
        best_open_skill = max(
            (astronaut.radar_scores.get(r, 1.5) / 10.0 for r in base_open_seats),
            default=0.0,
        )
        role_comp = min(0.20, best_open_skill * 0.20)

    # 2. Goal & Time Alignment (0.35): goal match (55%) + hours_per_week band fit (45%)
    goal_fit = 1.0 if astronaut.goal == crew.goal else 0.25
    time_dist = abs(
        TIME_BAND_INDEX[astronaut.hours_per_week] - TIME_BAND_INDEX[crew.hours_per_week]
    )
    time_fit = CREW_TIME_DISTANCE_SCORE[time_dist]
    goal_time = 0.55 * goal_fit + 0.45 * time_fit

    # 3. Trust Score (0.25): normalized Bayesian rating with sharp High Dropout Risk cap
    base_trust = max(0.0, min(1.0, (astronaut.trust.effective_rating - 1.0) / 4.0))
    trust_val = min(0.15, base_trust * 0.25) if astronaut.trust.high_dropout_risk else base_trust

    breakdown = CrewScoreBreakdown(
        role_complement=round(role_comp * 100.0, 1),
        goal_time_alignment=round(goal_time * 100.0, 1),
        trust_score=round(trust_val * 100.0, 1),
    )
    match_percent = int(round(_crew_weighted_percent(breakdown)))

    explanation = _build_crew_explanation(
        astronaut=astronaut,
        crew=crew,
        fills_open_seat=fills_open_seat,
        matched_seat_role=matched_seat_role,
        is_last_seat_to_launch=is_last_seat_to_launch,
        time_dist=time_dist,
    )
    fleet_role_counts = (
        role_open_counts if role_open_counts is not None else _compute_role_open_counts(SEED_CREWS)
    )
    ripple_impact_note = _build_ripple_impact_note(
        crew=crew,
        base_open_seats=base_open_seats,
        fills_open_seat=fills_open_seat,
        matched_seat_role=matched_seat_role,
        is_last_seat_to_launch=is_last_seat_to_launch,
        role_open_counts=fleet_role_counts,
    )

    # Apply session-scoped join overlay without mutating seed data or base score
    join_status: JoinStatus = "open"
    display_filled = list(base_filled_roles)
    display_open = list(base_open_seats)
    session_record = (join_requests or {}).get(crew.crew_id)
    if session_record is not None:
        raw_status = session_record.get("status")
        if raw_status in ("open", "requested", "joined"):
            join_status = raw_status
        session_role = session_record.get("matched_role")
        if join_status == "joined" and session_role in display_open:
            display_open.remove(session_role)
            display_filled.append(session_role)

    return CrewMatch(
        crew_id=crew.crew_id,
        ship_name=crew.ship_name,
        mission_id=crew.mission_id,
        mission_name=crew.mission_name,
        goal=crew.goal,
        hours_per_week=crew.hours_per_week,
        max_seats=crew.max_seats,
        filled_roles=display_filled,
        open_seats=display_open,
        avg_crew_trust=crew.avg_crew_trust,
        match_percent=match_percent,
        score_breakdown=breakdown,
        fills_open_seat=fills_open_seat,
        matched_seat_role=matched_seat_role,
        is_last_seat_to_launch=is_last_seat_to_launch,
        join_status=join_status,
        explanation=explanation,
        ripple_impact_note=ripple_impact_note,
        is_synthetic=crew.is_synthetic,
    )


def match_single_crew(
    astronaut: AstronautPass,
    crew: SeedCrew,
    join_requests: dict[str, dict[str, Any]] | None = None,
) -> CrewMatch:
    """Score a single crew with session overlay."""
    role_open_counts = _compute_role_open_counts(SEED_CREWS)
    return score_crew(
        astronaut,
        crew,
        join_requests=join_requests,
        role_open_counts=role_open_counts,
    )


def match_crews(
    astronaut: AstronautPass,
    crews: list[SeedCrew] | None = None,
    join_requests: dict[str, dict[str, Any]] | None = None,
) -> list[CrewMatch]:
    """Rank all crews deterministically using the 3-criteria MCDA Weighted Sum Model."""
    source_crews = crews if crews is not None else SEED_CREWS
    role_open_counts = _compute_role_open_counts(source_crews)
    scored = [
        score_crew(
            astronaut,
            crew,
            join_requests=join_requests,
            role_open_counts=role_open_counts,
        )
        for crew in source_crews
    ]
    scored.sort(
        key=lambda item: (
            -item.match_percent,
            -_crew_raw_score(item.score_breakdown),
            not item.is_last_seat_to_launch,
            -item.avg_crew_trust,
            item.crew_id,
        )
    )
    return scored


def _compute_category_match_from_text(
    astronaut: AstronautPass,
    category_text: str,
    fallback_roles: list[RoleType],
) -> float:
    """Compute domain affinity C in [0.0, 1.0] from category tokens and astronaut skills."""
    tokens = set(re.findall(r"[a-z0-9]+", category_text.lower()))
    domain_axes: list[RoleType] = []
    domain_skills: set[str] = set()

    for rule_tokens, rule_axes, rule_skills in CATEGORY_DOMAIN_RULES:
        if tokens & rule_tokens:
            for axis in rule_axes:
                if axis not in domain_axes:
                    domain_axes.append(axis)
            domain_skills.update(rule_skills)

    if not domain_axes:
        domain_axes = list(fallback_roles) if fallback_roles else [astronaut.primary_role]

    best_domain_radar = max(astronaut.radar_scores.get(ax, 1.5) for ax in domain_axes) / 10.0
    if astronaut.primary_role in domain_axes:
        axis_bonus = 1.0
    elif any(role in domain_axes for role in astronaut.secondary_roles):
        axis_bonus = 0.70
    else:
        axis_bonus = 0.20

    axis_base = 0.65 * best_domain_radar + 0.35 * axis_bonus

    if astronaut.skills and domain_skills:
        matched_skill_count = sum(
            1 for skill in astronaut.skills if skill.skill_key in domain_skills
        )
        skill_overlap = min(1.0, matched_skill_count / min(len(astronaut.skills), 3))
        category_score = 0.70 * axis_base + 0.30 * skill_overlap
    else:
        category_score = axis_base

    return min(1.0, max(0.0, category_score))


def _compute_category_match(astronaut: AstronautPass, mission: SeedMission) -> float:
    """Compute domain affinity C in [0.0, 1.0] from mission category tokens and astronaut skills."""
    return _compute_category_match_from_text(astronaut, mission.category, mission.required_roles)


def _mcda_weighted_percent(breakdown: MissionScoreBreakdown) -> float:
    """Compute exact 5-criteria MCDA Weighted Sum Model score in [0.0, 100.0]."""
    return (
        0.35 * breakdown.skill_match
        + 0.25 * breakdown.requirement_match
        + 0.20 * breakdown.experience_match
        + 0.10 * breakdown.timeline_match
        + 0.10 * breakdown.category_match
    )


def _mcda_raw_score(breakdown: MissionScoreBreakdown) -> float:
    """Return normalized MCDA raw score in [0.0, 1.0]."""
    return _mcda_weighted_percent(breakdown) / 100.0


def _build_mission_explanation(
    astronaut: AstronautPass,
    mission: SeedMission,
    best_role: RoleType,
    breakdown: MissionScoreBreakdown,
) -> str:
    """Build concise deterministic Vietnamese explanation highlighting strongest MCDA criteria."""
    best_score = astronaut.radar_scores.get(best_role, 1.5)
    criteria: list[tuple[str, float, float]] = [
        ("Kỹ năng", breakdown.skill_match, 0.35),
        ("Yêu cầu vai trò & mục tiêu", breakdown.requirement_match, 0.25),
        ("Kinh nghiệm", breakdown.experience_match, 0.20),
        ("Thời gian", breakdown.timeline_match, 0.10),
        ("Lĩnh vực", breakdown.category_match, 0.10),
    ]
    top_two = sorted(criteria, key=lambda item: (-item[1], -item[2]))[:2]
    highlights = " & ".join(f"{label} ({score:.0f}%)" for label, score, _ in top_two)
    return (
        f"Nổi bật ở {highlights} • "
        f"Phát huy thế mạnh {best_role} ({best_score:.1f}/10) cho sân chơi {mission.name}."
    )


def score_mission(astronaut: AstronautPass, mission: SeedMission) -> MissionMatch:
    """Score a single mission deterministically with the 5-criteria MCDA WSM formula."""
    # 1. S — Skill Match (0.35): average radar_scores[role] / 10 across required_roles
    if mission.required_roles:
        best_role = max(
            mission.required_roles,
            key=lambda r: astronaut.radar_scores.get(r, 1.5),
        )
        req_norms = [
            min(1.0, max(0.0, astronaut.radar_scores.get(r, 1.5) / 10.0))
            for r in mission.required_roles
        ]
        skill_score = sum(req_norms) / len(req_norms)
    else:
        best_role = astronaut.primary_role
        skill_score = min(
            1.0,
            max(0.0, astronaut.radar_scores.get(astronaut.primary_role, 1.5) / 10.0),
        )

    # 2. R — Requirement Match (0.25): role requirement fit blended with goal alignment
    if not mission.required_roles or astronaut.primary_role in mission.required_roles:
        role_req_fit = 1.0
    elif any(role in mission.required_roles for role in astronaut.secondary_roles):
        role_req_fit = 0.75
    else:
        role_req_fit = 0.35
    goal_fit = 1.0 if astronaut.goal == mission.target_goal else 0.25
    requirement_score = 0.60 * role_req_fit + 0.40 * goal_fit

    # 3. E — Experience Match (0.20): experience_level vs mission difficulty_level
    level_dist = abs(
        LEVEL_INDEX[astronaut.experience_level] - LEVEL_INDEX[mission.difficulty_level]
    )
    experience_score = LEVEL_DISTANCE_SCORE[level_dist]

    # 4. T — Timeline Match (0.10): hours_per_week vs mission intensity
    time_dist = abs(
        TIME_BAND_INDEX[astronaut.hours_per_week] - TIME_BAND_INDEX[mission.intensity]
    )
    timeline_score = TIME_DISTANCE_SCORE[time_dist]

    # 5. C — Category Match (0.10): domain affinity between category & astronaut axes/skills
    category_score = _compute_category_match(astronaut, mission)

    breakdown = MissionScoreBreakdown(
        skill_match=round(skill_score * 100.0, 1),
        requirement_match=round(requirement_score * 100.0, 1),
        experience_match=round(experience_score * 100.0, 1),
        timeline_match=round(timeline_score * 100.0, 1),
        category_match=round(category_score * 100.0, 1),
    )
    weighted_pct = _mcda_weighted_percent(breakdown)
    match_percent = int(round(weighted_pct))

    explanation = _build_mission_explanation(
        astronaut=astronaut,
        mission=mission,
        best_role=best_role,
        breakdown=breakdown,
    )

    return MissionMatch(
        mission_id=mission.mission_id,
        name=mission.name,
        planet_theme=mission.planet_theme,
        category=mission.category,
        deadline_label=mission.deadline_label,
        prize_pool_label=mission.prize_pool_label,
        intensity=mission.intensity,
        target_goal=mission.target_goal,
        difficulty_level=mission.difficulty_level,
        required_roles=list(mission.required_roles),
        match_percent=match_percent,
        score_breakdown=breakdown,
        explanation=explanation,
        is_synthetic=mission.is_synthetic,
    )


def match_missions(
    astronaut: AstronautPass,
    missions: list[SeedMission] | None = None,
) -> list[MissionMatch]:
    """Rank all missions deterministically using the 5-criteria MCDA Weighted Sum Model."""
    source_missions = missions if missions is not None else SEED_MISSIONS
    scored = [score_mission(astronaut, mission) for mission in source_missions]
    scored.sort(
        key=lambda item: (
            -item.match_percent,
            -_mcda_raw_score(item.score_breakdown),
            item.mission_id,
        )
    )
    return scored


def build_organizer_fleet_radar(
    onboarded_role_counts: dict[RoleType, int] | None = None,
    missions: list[SeedMission] | None = None,
    crews: list[SeedCrew] | None = None,
) -> OrganizerFleetRadarResponse:
    """Compute zero-LLM organizer fleet scarcity, bottlenecks, and launch-ready ships."""
    source_missions = missions if missions is not None else SEED_MISSIONS
    source_crews = crews if crews is not None else SEED_CREWS
    onboarded = onboarded_role_counts or {}

    open_counts = _compute_role_open_counts(source_crews)
    launch_ready_ships = [
        LaunchReadyShipItem(
            crew_id=crew.crew_id,
            ship_name=crew.ship_name,
            mission_name=crew.mission_name,
            missing_role=crew.open_seats[0],
            avg_crew_trust=crew.avg_crew_trust,
        )
        for crew in source_crews
        if len(crew.open_seats) == 1
    ]
    launch_ready_ships.sort(key=lambda item: (-item.avg_crew_trust, item.crew_id))

    launch_ready_by_role: dict[RoleType, int] = {role: 0 for role in ALL_ROLES}
    for ship in launch_ready_ships:
        launch_ready_by_role[ship.missing_role] += 1

    role_demand: list[RoleDemandItem] = []
    for role in ALL_ROLES:
        open_count = open_counts[role]
        onboarded_count = int(onboarded.get(role, 0))
        net_gap = open_count - onboarded_count
        if net_gap >= 4:
            scarcity: ScarcityLevel = "critical"
        elif net_gap >= 2:
            scarcity = "high"
        else:
            scarcity = "balanced"
        role_demand.append(
            RoleDemandItem(
                role=role,
                open_seats_count=open_count,
                onboarded_astronauts_count=onboarded_count,
                net_gap=net_gap,
                scarcity_level=scarcity,
            )
        )

    bottleneck_item = max(
        role_demand,
        key=lambda item: (
            item.net_gap,
            item.open_seats_count,
            launch_ready_by_role[item.role],
            -ALL_ROLES.index(item.role),
        ),
    )
    bottleneck_role = bottleneck_item.role
    unlockable_count = launch_ready_by_role[bottleneck_role]
    recommended_action = (
        f"Ưu tiên tuyển thêm ứng viên {bottleneck_role} "
        f"(thiếu ròng {bottleneck_item.net_gap} vị trí / {bottleneck_item.open_seats_count} "
        f"ghế trống) — mở khóa ngay {unlockable_count} phi thuyền đang chờ ghế cuối để cất cánh."
    )

    return OrganizerFleetRadarResponse(
        total_missions=len(source_missions),
        total_ships=len(source_crews),
        launch_ready_ships_count=len(launch_ready_ships),
        total_open_seats=sum(open_counts.values()),
        role_demand=role_demand,
        bottleneck_role=bottleneck_role,
        launch_ready_ships=launch_ready_ships,
        recommended_organizer_action=recommended_action,
        is_synthetic=True,
    )
