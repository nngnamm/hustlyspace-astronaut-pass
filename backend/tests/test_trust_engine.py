"""Unit tests for Bayesian-smoothed Trust Score engine and anti-ghosting red flags."""

from __future__ import annotations

from app.schemas.models import PeerReviewItem
from app.services.trust_engine import (
    compute_prior_rating,
    compute_review_weighted_score,
    compute_trust_breakdown,
)


def _make_review(
    review_id: str,
    deadline: int = 5,
    contribution: int = 5,
    communication: int = 5,
    dropped_out: bool = False,
) -> PeerReviewItem:
    return PeerReviewItem(
        review_id=review_id,
        astronaut_id="astro-1",
        reviewer_name="Peer Tester",
        mission_name="HACK@HUSTLY AI Sprint",
        deadline_score=deadline,
        contribution_score=contribution,
        communication_score=communication,
        weighted_score=compute_review_weighted_score(deadline, contribution, communication),
        dropped_out=dropped_out,
        comment="Good teammate",
        created_at="2026-12-18T12:00:00+00:00",
    )


def test_cold_start_prior_mapping_and_badges() -> None:
    """Verify linear base_trust_score -> prior_rating mapping and rookie badges."""
    assert compute_prior_rating(40) == 3.20
    assert compute_prior_rating(75) == 4.02
    assert compute_prior_rating(100) == 4.60

    low_trust = compute_trust_breakdown(
        edu_email=0,
        github_or_gitlab=0,
        linkedin=0,
        portfolio=0,
        detected_links=[],
    )
    assert low_trust.base_trust_score == 40
    assert low_trust.prior_rating == 3.20
    assert low_trust.effective_rating == 3.20
    assert low_trust.badge_label == "New Explorer"
    assert low_trust.badge_tone == "amber"

    verified_trust = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=15,
        linkedin=0,
        portfolio=0,
        detected_links=["https://github.com/test", "hust.edu.vn"],
    )
    assert verified_trust.base_trust_score == 75
    assert verified_trust.prior_rating == 4.02
    assert verified_trust.effective_rating == 4.02
    assert verified_trust.badge_label == "Verified Rookie"
    assert verified_trust.badge_tone == "cyan"


def test_bayesian_update_five_star_lift() -> None:
    """Verify m=2.0 Bayesian smoothing lifts effective_rating and promotes badge tiers."""
    # base(40) + edu(20) + portfolio(10) = 70 -> prior = 3.90
    initial = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=0,
        linkedin=0,
        portfolio=10,
        detected_links=["hust.edu.vn", "https://kaggle.com/u"],
        reviews=[],
    )
    assert initial.base_trust_score == 70
    assert initial.prior_rating == 3.90

    one_review = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=0,
        linkedin=0,
        portfolio=10,
        detected_links=["hust.edu.vn", "https://kaggle.com/u"],
        reviews=[_make_review("r1", 5, 5, 5)],
    )
    # (2 * 3.90 + 5.0) / 3 = 12.8 / 3 = 4.27
    assert one_review.effective_rating == 4.27
    assert one_review.review_count == 1
    assert one_review.badge_label == "4.3★ Solid Teammate"
    assert one_review.badge_tone == "cyan"

    three_reviews = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=0,
        linkedin=0,
        portfolio=10,
        detected_links=["hust.edu.vn", "https://kaggle.com/u"],
        reviews=[
            _make_review("r1", 5, 5, 5),
            _make_review("r2", 5, 5, 5),
            _make_review("r3", 5, 5, 5),
        ],
    )
    # (2 * 3.90 + 15.0) / 5 = 22.8 / 5 = 4.56
    assert three_reviews.effective_rating == 4.56
    assert three_reviews.badge_label == "4.6★ Reliable Crew"
    assert three_reviews.badge_tone == "emerald"


def test_two_dropout_incidents_triggers_red_flag() -> None:
    """2+ dropouts trigger High Dropout Risk (rose), while 1 dropout does not."""
    single_dropout = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=15,
        linkedin=15,
        portfolio=0,
        detected_links=[],
        reviews=[_make_review("r1", 4, 4, 4, dropped_out=True)],
    )
    assert single_dropout.dropout_incidents == 1
    assert single_dropout.high_dropout_risk is False
    assert single_dropout.badge_label != "High Dropout Risk"

    two_dropouts = compute_trust_breakdown(
        edu_email=20,
        github_or_gitlab=15,
        linkedin=15,
        portfolio=0,
        detected_links=[],
        reviews=[
            _make_review("r1", 4, 4, 4, dropped_out=True),
            _make_review("r2", 3, 3, 4, dropped_out=True),
        ],
    )
    assert two_dropouts.dropout_incidents == 2
    assert two_dropouts.high_dropout_risk is True
    assert two_dropouts.badge_label == "High Dropout Risk"
    assert two_dropouts.badge_tone == "rose"
