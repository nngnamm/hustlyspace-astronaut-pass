"""Deterministic Complementary Crew Match & Mission Match with Vietnamese NLG explanations."""

from __future__ import annotations

from typing import Any

from app.data.seed import SEED_CREWS, SEED_MISSIONS
from app.schemas.models import (
    ALL_ROLES,
    AstronautPass,
    CrewMatch,
    ExperienceLevel,
    GoalType,
    JoinStatus,
    LaunchReadyShipItem,
    MissionMatch,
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


def _score_crew(
    astronaut: AstronautPass,
    crew: SeedCrew,
    join_requests: dict[str, dict[str, Any]] | None = None,
    role_open_counts: dict[RoleType, int] | None = None,
) -> tuple[CrewMatch, float]:
    """Compute complementary crew match on base open seats, then apply session join overlay."""
    base_open_seats = list(crew.open_seats)
    base_filled_roles = list(crew.filled_roles)

    fills_open_seat = False
    matched_seat_role: RoleType | None = None
    role_complement = 0.0

    if astronaut.primary_role in base_open_seats:
        role_complement = 1.00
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
            role_complement = 0.75
            fills_open_seat = True
            matched_seat_role = best_role

    goal_match = 1.0 if astronaut.goal == crew.goal else 0.25
    time_dist = abs(
        TIME_BAND_INDEX[astronaut.hours_per_week] - TIME_BAND_INDEX[crew.hours_per_week]
    )
    time_match = TIME_DISTANCE_SCORE[time_dist]
    commitment_alignment = 0.60 * goal_match + 0.40 * time_match

    trust_component = (
        0.50 * (astronaut.trust.effective_rating / 5.0)
        + 0.50 * (crew.avg_crew_trust / 5.0)
    )

    raw_score = 0.40 * role_complement + 0.35 * commitment_alignment + 0.25 * trust_component
    adjusted_score = raw_score * 0.35 if not fills_open_seat else raw_score

    is_last_seat_to_launch = len(base_open_seats) == 1 and fills_open_seat
    launch_boost = 0.03 if is_last_seat_to_launch else 0.0
    final_score = min(0.99, adjusted_score + launch_boost)
    match_percent = int(round(min(0.99, max(0.05, final_score)) * 100))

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

    crew_match = CrewMatch(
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
        score_breakdown={
            "role_complement": round(role_complement, 3),
            "commitment_alignment": round(commitment_alignment, 3),
            "trust_component": round(trust_component, 3),
            "mismatch_penalty_applied": 1.0 if not fills_open_seat else 0.0,
            "launch_ready_boost": round(launch_boost, 3),
        },
        fills_open_seat=fills_open_seat,
        matched_seat_role=matched_seat_role,
        is_last_seat_to_launch=is_last_seat_to_launch,
        join_status=join_status,
        explanation=explanation,
        ripple_impact_note=ripple_impact_note,
        is_synthetic=crew.is_synthetic,
    )
    return crew_match, final_score


def match_single_crew(
    astronaut: AstronautPass,
    crew: SeedCrew,
    join_requests: dict[str, dict[str, Any]] | None = None,
) -> CrewMatch:
    """Score a single crew with session overlay."""
    role_open_counts = _compute_role_open_counts(SEED_CREWS)
    matched, _ = _score_crew(
        astronaut,
        crew,
        join_requests=join_requests,
        role_open_counts=role_open_counts,
    )
    return matched


def match_crews(
    astronaut: AstronautPass,
    crews: list[SeedCrew] | None = None,
    join_requests: dict[str, dict[str, Any]] | None = None,
) -> list[CrewMatch]:
    """Rank all crews deterministically by complementary open-seat fit, commitment, and trust."""
    source_crews = crews if crews is not None else SEED_CREWS
    role_open_counts = _compute_role_open_counts(source_crews)
    scored = [
        _score_crew(
            astronaut,
            crew,
            join_requests=join_requests,
            role_open_counts=role_open_counts,
        )
        for crew in source_crews
    ]
    scored.sort(
        key=lambda item: (
            -item[0].match_percent,
            -item[1],
            not item[0].is_last_seat_to_launch,
            -item[0].avg_crew_trust,
            item[0].crew_id,
        )
    )
    return [item[0] for item in scored]


def _build_mission_explanation(
    astronaut: AstronautPass,
    mission: SeedMission,
    best_role: RoleType,
    time_dist: int,
) -> str:
    """Build deterministic 1-sentence Vietnamese explanation for a mission match."""
    best_score = astronaut.radar_scores.get(best_role, 1.5)
    goal_label = GOAL_LABELS[mission.target_goal]
    intensity_label = TIME_LABELS[mission.intensity]

    if astronaut.goal == mission.target_goal and time_dist == 0:
        fit_phrase = f"khớp tuyệt đối mục tiêu {goal_label} & cường độ {intensity_label}"
    elif astronaut.goal == mission.target_goal:
        fit_phrase = f"đúng mục tiêu {goal_label} với cường độ {intensity_label}"
    else:
        fit_phrase = f"cường độ {intensity_label} (hướng {goal_label})"

    return (
        f"Phát huy thế mạnh {best_role} ({best_score:.1f}/10) cho sân chơi {mission.name} • "
        f"{fit_phrase}."
    )


def match_missions(
    astronaut: AstronautPass,
    missions: list[SeedMission] | None = None,
) -> list[MissionMatch]:
    """Rank all missions deterministically by skill relevance, commitment fit, and level fit."""
    source_missions = missions if missions is not None else SEED_MISSIONS
    scored: list[tuple[MissionMatch, float]] = []

    for mission in source_missions:
        if mission.required_roles:
            best_role = max(
                mission.required_roles,
                key=lambda r: astronaut.radar_scores.get(r, 1.5),
            )
            req_norms = [astronaut.radar_scores.get(r, 1.5) / 10.0 for r in mission.required_roles]
            skill_relevance = 0.70 * max(req_norms) + 0.30 * (sum(req_norms) / len(req_norms))
        else:
            best_role = astronaut.primary_role
            skill_relevance = astronaut.radar_scores.get(best_role, 1.5) / 10.0

        goal_match = 1.0 if astronaut.goal == mission.target_goal else 0.25
        time_dist = abs(
            TIME_BAND_INDEX[astronaut.hours_per_week] - TIME_BAND_INDEX[mission.intensity]
        )
        time_match = TIME_DISTANCE_SCORE[time_dist]
        commitment_fit = 0.55 * goal_match + 0.45 * time_match

        level_dist = abs(
            LEVEL_INDEX[astronaut.experience_level] - LEVEL_INDEX[mission.difficulty_level]
        )
        level_fit = LEVEL_DISTANCE_SCORE[level_dist]

        final_score = 0.45 * skill_relevance + 0.35 * commitment_fit + 0.20 * level_fit
        match_percent = int(round(min(0.99, max(0.05, final_score)) * 100))

        explanation = _build_mission_explanation(
            astronaut=astronaut,
            mission=mission,
            best_role=best_role,
            time_dist=time_dist,
        )

        mission_match = MissionMatch(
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
            score_breakdown={
                "skill_relevance": round(skill_relevance, 3),
                "commitment_fit": round(commitment_fit, 3),
                "level_fit": round(level_fit, 3),
            },
            explanation=explanation,
            is_synthetic=mission.is_synthetic,
        )
        scored.append((mission_match, final_score))

    scored.sort(key=lambda item: (-item[0].match_percent, -item[1], item[0].mission_id))
    return [item[0] for item in scored]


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
