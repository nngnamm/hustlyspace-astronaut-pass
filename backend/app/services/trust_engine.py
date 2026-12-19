"""Bayesian-smoothed Trust Score engine, badge assignment, and anti-ghosting red flags."""

from __future__ import annotations

from app.schemas.models import BadgeTone, PeerReviewItem, TrustBreakdown, VerifiedLinkStatus

PRIOR_WEIGHT = 2.0

PRIVACY_POLICY_NOTE = (
    "Điểm uy tín áp dụng làm mượt Bayes (trọng số tiên nghiệm m=2.0) để chống thiên lệch "
    "cold-start; chỉ hiển thị chỉ số tổng hợp & huy hiệu, tuyệt đối không công khai số điện "
    "thoại hoặc email cá nhân."
)


def compute_prior_rating(base_trust_score: int) -> float:
    """Linearly map base_trust_score (40..100) into prior_rating (3.20..4.60)."""
    clamped = max(40, min(100, base_trust_score))
    prior = 3.2 + ((clamped - 40) / 60.0) * 1.4
    return round(prior, 2)


def compute_review_weighted_score(
    deadline_score: int,
    contribution_score: int,
    communication_score: int,
) -> float:
    """Weighted peer review score: 40% deadline, 40% contribution, 20% communication."""
    score = 0.40 * deadline_score + 0.40 * contribution_score + 0.20 * communication_score
    return round(score, 2)


def assign_badge(
    base_trust_score: int,
    effective_rating: float,
    review_count: int,
    dropout_incidents: int,
) -> tuple[str, BadgeTone]:
    """Assign trust badge label and UI tone with anti-ghosting red flag."""
    if dropout_incidents >= 2:
        return ("High Dropout Risk", "rose")
    if review_count == 0:
        if base_trust_score >= 70:
            return ("Verified Rookie", "cyan")
        return ("New Explorer", "amber")
    if effective_rating >= 4.5:
        return (f"{effective_rating:.1f}★ Reliable Crew", "emerald")
    if effective_rating >= 3.8:
        return (f"{effective_rating:.1f}★ Solid Teammate", "cyan")
    return (f"{effective_rating:.1f}★ Needs Alignment", "amber")


def compute_trust_breakdown(
    edu_email: int,
    github_or_gitlab: int,
    linkedin: int,
    portfolio: int,
    detected_links: list[str],
    reviews: list[PeerReviewItem] | None = None,
    link_verifications: list[VerifiedLinkStatus] | None = None,
) -> TrustBreakdown:
    """Build complete TrustBreakdown from deterministic CV signals and peer reviews."""
    base = 40
    base_trust_score = min(100, base + edu_email + github_or_gitlab + linkedin + portfolio)
    prior_rating = compute_prior_rating(base_trust_score)

    review_list = reviews or []
    review_count = len(review_list)
    sum_reviews = sum(
        0.40 * r.deadline_score + 0.40 * r.contribution_score + 0.20 * r.communication_score
        for r in review_list
    )
    effective_rating = round(
        (PRIOR_WEIGHT * prior_rating + sum_reviews) / (PRIOR_WEIGHT + review_count),
        2,
    )
    effective_rating = max(1.00, min(5.00, effective_rating))

    dropout_incidents = sum(1 for r in review_list if r.dropped_out)
    badge_label, badge_tone = assign_badge(
        base_trust_score=base_trust_score,
        effective_rating=effective_rating,
        review_count=review_count,
        dropout_incidents=dropout_incidents,
    )

    return TrustBreakdown(
        base=base,
        edu_email=edu_email,
        github_or_gitlab=github_or_gitlab,
        linkedin=linkedin,
        portfolio=portfolio,
        detected_links=list(detected_links),
        link_verifications=list(link_verifications or []),
        base_trust_score=base_trust_score,
        prior_rating=prior_rating,
        effective_rating=effective_rating,
        review_count=review_count,
        dropout_incidents=dropout_incidents,
        high_dropout_risk=dropout_incidents >= 2,
        badge_label=badge_label,
        badge_tone=badge_tone,
    )


def recompute_trust_from_existing(
    current: TrustBreakdown,
    reviews: list[PeerReviewItem],
) -> TrustBreakdown:
    """Recalculate TrustBreakdown preserving deterministic CV signals with updated reviews."""
    return compute_trust_breakdown(
        edu_email=current.edu_email,
        github_or_gitlab=current.github_or_gitlab,
        linkedin=current.linkedin,
        portfolio=current.portfolio,
        detected_links=current.detected_links,
        reviews=reviews,
        link_verifications=current.link_verifications,
    )
