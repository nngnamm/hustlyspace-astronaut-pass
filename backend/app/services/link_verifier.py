"""Async anti-spoofing live HTTP link verification for CV trust signals."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

import httpx

from app.schemas.models import LinkPlatform, VerifiedLinkStatus
from app.services.pdf_processor import PORTFOLIO_DOMAINS, TrustSignals

VERIFY_USER_AGENT = "HustlyspaceTrustCheck/1.0"


@dataclass(frozen=True)
class LinkVerificationOutcome:
    """Verified trust signal points, per-link status entries, and Vietnamese warnings."""

    trust_signals: TrustSignals
    link_verifications: list[VerifiedLinkStatus]
    ambiguities: list[str]


def classify_link_platform(url: str) -> LinkPlatform:
    """Classify a sanitized web URL into a trust signal platform."""
    lowered = url.lower()
    if "github.com/" in lowered or "gitlab.com/" in lowered:
        return "github_gitlab"
    if "linkedin.com/in/" in lowered:
        return "linkedin"
    if any(dom in lowered for dom in PORTFOLIO_DOMAINS):
        return "portfolio"
    return "other"


def _platform_full_points(platform: LinkPlatform) -> int:
    if platform == "github_gitlab":
        return 15
    if platform == "linkedin":
        return 15
    if platform == "portfolio":
        return 10
    if platform == "edu_email":
        return 20
    return 0


async def _verify_single_url(
    url: str,
    http_client: httpx.AsyncClient,
) -> tuple[VerifiedLinkStatus, str | None]:
    """Perform HEAD (fallback GET on 405) check for a single URL."""
    platform = classify_link_platform(url)
    full_points = _platform_full_points(platform)

    try:
        response = await http_client.head(url)
        if response.status_code == 405:
            response = await http_client.get(url)
        code = int(response.status_code)
    except (httpx.HTTPError, TimeoutError, OSError):
        if platform == "linkedin":
            return (
                VerifiedLinkStatus(
                    url=url,
                    platform=platform,
                    status="bot_protected_format_valid",
                    http_status=None,
                    points_awarded=full_points,
                ),
                None,
            )
        half_points = full_points // 2
        warning = (
            f"Không thể kết nối xác minh trực tiếp liên kết {url} "
            f"(tạm cộng {half_points}/{full_points} điểm uy tín)."
            if full_points > 0
            else None
        )
        return (
            VerifiedLinkStatus(
                url=url,
                platform=platform,
                status="unreachable_unverified",
                http_status=None,
                points_awarded=half_points,
            ),
            warning,
        )

    if 200 <= code <= 399:
        return (
            VerifiedLinkStatus(
                url=url,
                platform=platform,
                status="verified_live",
                http_status=code,
                points_awarded=full_points,
            ),
            None,
        )

    if code in (404, 410):
        warning = (
            f"Liên kết {url} trả về {code} (không tồn tại) nên không được cộng điểm uy tín."
            if full_points > 0
            else None
        )
        return (
            VerifiedLinkStatus(
                url=url,
                platform=platform,
                status="broken_or_fake",
                http_status=code,
                points_awarded=0,
            ),
            warning,
        )

    if platform == "linkedin" and code in (403, 999):
        return (
            VerifiedLinkStatus(
                url=url,
                platform=platform,
                status="bot_protected_format_valid",
                http_status=code,
                points_awarded=full_points,
            ),
            None,
        )

    if platform == "linkedin":
        return (
            VerifiedLinkStatus(
                url=url,
                platform=platform,
                status="bot_protected_format_valid",
                http_status=code,
                points_awarded=full_points,
            ),
            None,
        )

    half_points = full_points // 2
    warning = (
        f"Liên kết {url} phản hồi HTTP {code} nên chưa thể xác minh hoàn toàn "
        f"(tạm cộng {half_points}/{full_points} điểm uy tín)."
        if full_points > 0
        else None
    )
    return (
        VerifiedLinkStatus(
            url=url,
            platform=platform,
            status="unreachable_unverified",
            http_status=code,
            points_awarded=half_points,
        ),
        warning,
    )


def _extract_edu_domains(detected_emails: list[str]) -> list[str]:
    edu_domains: list[str] = []
    for email in detected_emails:
        if "@" not in email:
            continue
        domain = email.split("@", 1)[1].strip().lower()
        if (domain.endswith(".edu") or domain.endswith(".edu.vn")) and domain not in edu_domains:
            edu_domains.append(domain)
    return edu_domains


async def verify_trust_signals(
    detected_links: list[str],
    detected_emails: list[str],
    skip_live_check: bool = False,
    timeout_sec: float = 2.0,
    http_client: httpx.AsyncClient | None = None,
) -> LinkVerificationOutcome:
    """Concurrently verify CV links and compute anti-spoofed trust signals."""
    verifications: list[VerifiedLinkStatus] = []
    ambiguities: list[str] = []

    edu_domains = _extract_edu_domains(detected_emails)
    for domain in edu_domains:
        verifications.append(
            VerifiedLinkStatus(
                url=f"edu:{domain}",
                platform="edu_email",
                status="skipped_test_mode" if skip_live_check else "domain_matched_otp_pending",
                http_status=None,
                points_awarded=20,
            )
        )

    if skip_live_check:
        for url in detected_links:
            platform = classify_link_platform(url)
            verifications.append(
                VerifiedLinkStatus(
                    url=url,
                    platform=platform,
                    status="skipped_test_mode",
                    http_status=None,
                    points_awarded=_platform_full_points(platform),
                )
            )
    elif detected_links:
        if http_client is not None:
            results = await asyncio.gather(
                *(_verify_single_url(url, http_client) for url in detected_links)
            )
        else:
            async with httpx.AsyncClient(
                timeout=timeout_sec,
                follow_redirects=True,
                headers={"User-Agent": VERIFY_USER_AGENT},
            ) as owned_client:
                results = await asyncio.gather(
                    *(_verify_single_url(url, owned_client) for url in detected_links)
                )
        for status_item, warning in results:
            verifications.append(status_item)
            if warning:
                ambiguities.append(warning)

    edu_points = 20 if edu_domains else 0
    github_points = max(
        (v.points_awarded for v in verifications if v.platform == "github_gitlab"),
        default=0,
    )
    linkedin_points = max(
        (v.points_awarded for v in verifications if v.platform == "linkedin"),
        default=0,
    )
    portfolio_points = max(
        (v.points_awarded for v in verifications if v.platform == "portfolio"),
        default=0,
    )
    base_trust_score = min(
        100,
        40 + edu_points + github_points + linkedin_points + portfolio_points,
    )

    signals = TrustSignals(
        edu_email=edu_points,
        github_or_gitlab=github_points,
        linkedin=linkedin_points,
        portfolio=portfolio_points,
        base_trust_score=base_trust_score,
        detected_links=list(detected_links),
    )
    return LinkVerificationOutcome(
        trust_signals=signals,
        link_verifications=verifications,
        ambiguities=ambiguities,
    )
