"""Tests for Organizer Fleet Intelligence endpoint and CrewMatch ripple impact signal."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_organizer_fleet_radar_counts_and_bottleneck(client: TestClient) -> None:
    """Verify GET /api/v1/organizer/fleet-radar counts, launch-ready ships, and live supply."""
    initial_resp = client.get("/api/v1/organizer/fleet-radar")
    assert initial_resp.status_code == 200
    data = initial_resp.json()

    assert data["total_missions"] == 6
    assert data["total_ships"] == 12
    assert data["launch_ready_ships_count"] == 7
    assert data["total_open_seats"] == 17
    assert data["is_synthetic"] is True
    assert len(data["launch_ready_ships"]) == 7

    demand_by_role = {item["role"]: item for item in data["role_demand"]}
    assert demand_by_role["Dev"]["open_seats_count"] == 5
    assert demand_by_role["Data"]["open_seats_count"] == 5
    assert demand_by_role["BA"]["open_seats_count"] == 4
    assert demand_by_role["Design"]["open_seats_count"] == 3
    assert demand_by_role["Data"]["scarcity_level"] == "critical"

    # Data & Dev both have 5 open seats (net_gap 5), Data unlocks 2 launch-ready ships vs Dev's 1
    assert data["bottleneck_role"] in ("Data", "Dev")
    assert data["bottleneck_role"] in data["recommended_organizer_action"]

    # Onboard 2 Data astronauts and verify onboarded_astronauts_count & net_gap update dynamically
    for _ in range(2):
        onboard = client.post(
            "/api/v1/astronaut/onboard",
            data={"sample_id": "sample_linh_data", "goal": "try_hard", "hours_per_week": "gt10"},
        )
        assert onboard.status_code == 200
        top_crew = onboard.json()["top_crews"][0]
        assert top_crew["is_last_seat_to_launch"] is True
        assert "+1 phi thuyền đủ điều kiện cất cánh" in top_crew["ripple_impact_note"]

    updated_resp = client.get("/api/v1/organizer/fleet-radar")
    assert updated_resp.status_code == 200
    updated = updated_resp.json()
    updated_by_role = {item["role"]: item for item in updated["role_demand"]}
    assert updated_by_role["Data"]["onboarded_astronauts_count"] == 2
    assert updated_by_role["Data"]["net_gap"] == 3
    assert updated["bottleneck_role"] == "Dev"
