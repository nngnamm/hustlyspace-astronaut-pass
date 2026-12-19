"""Unit tests for async live anti-spoofing link verification."""

from __future__ import annotations

import asyncio

import httpx

from app.services.link_verifier import verify_trust_signals


def test_github_200_404_and_linkedin_999_verification() -> None:
    """Verify GitHub 200 -> +15, GitHub 404 -> 0 + warning, LinkedIn 999 -> bot_protected +15."""

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if url == "https://github.com/torvalds":
            return httpx.Response(200)
        if url == "https://github.com/hustly-nonexistent-user-999999":
            return httpx.Response(404)
        if url == "https://linkedin.com/in/nhatminh-ba":
            return httpx.Response(999)
        if url == "https://my-portfolio.vercel.app":
            if request.method == "HEAD":
                return httpx.Response(405)
            return httpx.Response(200)
        return httpx.Response(404)

    async def _run() -> None:
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as mock_client:
            # Case 1: Live GitHub + LinkedIn 999 + Portfolio (405 -> GET 200) + .edu.vn
            outcome_live = await verify_trust_signals(
                detected_links=[
                    "https://github.com/torvalds",
                    "https://linkedin.com/in/nhatminh-ba",
                    "https://my-portfolio.vercel.app",
                ],
                detected_emails=["minh@hust.edu.vn"],
                skip_live_check=False,
                http_client=mock_client,
            )
            by_url = {v.url: v for v in outcome_live.link_verifications}
            assert by_url["https://github.com/torvalds"].status == "verified_live"
            assert by_url["https://github.com/torvalds"].http_status == 200
            assert by_url["https://github.com/torvalds"].points_awarded == 15

            assert by_url["https://linkedin.com/in/nhatminh-ba"].status == (
                "bot_protected_format_valid"
            )
            assert by_url["https://linkedin.com/in/nhatminh-ba"].http_status == 999
            assert by_url["https://linkedin.com/in/nhatminh-ba"].points_awarded == 15

            assert by_url["https://my-portfolio.vercel.app"].status == "verified_live"
            assert by_url["https://my-portfolio.vercel.app"].points_awarded == 10

            assert by_url["edu:hust.edu.vn"].status == "domain_matched_otp_pending"
            assert by_url["edu:hust.edu.vn"].points_awarded == 20
            assert outcome_live.trust_signals.base_trust_score == 100
            assert outcome_live.ambiguities == []

            # Case 2: Fake/404 GitHub gets 0 points and emits Vietnamese 404 ambiguity warning
            outcome_fake = await verify_trust_signals(
                detected_links=["https://github.com/hustly-nonexistent-user-999999"],
                detected_emails=[],
                skip_live_check=False,
                http_client=mock_client,
            )
            fake_status = outcome_fake.link_verifications[0]
            assert fake_status.status == "broken_or_fake"
            assert fake_status.http_status == 404
            assert fake_status.points_awarded == 0
            assert outcome_fake.trust_signals.github_or_gitlab == 0
            assert outcome_fake.trust_signals.base_trust_score == 40
            assert len(outcome_fake.ambiguities) == 1
            assert "404" in outcome_fake.ambiguities[0]

    asyncio.run(_run())


def test_unreachable_network_error_awards_half_points_and_skip_mode() -> None:
    """Network timeout awards half points rounded down; skip_live_check skips network cleanly."""

    def timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("simulated timeout", request=request)

    async def _run() -> None:
        transport = httpx.MockTransport(timeout_handler)
        async with httpx.AsyncClient(transport=transport) as mock_client:
            outcome = await verify_trust_signals(
                detected_links=[
                    "https://github.com/slow-user",
                    "https://demo.vercel.app",
                    "https://linkedin.com/in/timeout-user",
                ],
                detected_emails=[],
                skip_live_check=False,
                http_client=mock_client,
            )
            by_url = {v.url: v for v in outcome.link_verifications}
            assert by_url["https://github.com/slow-user"].status == "unreachable_unverified"
            assert by_url["https://github.com/slow-user"].points_awarded == 7
            assert by_url["https://demo.vercel.app"].status == "unreachable_unverified"
            assert by_url["https://demo.vercel.app"].points_awarded == 5
            assert (
                by_url["https://linkedin.com/in/timeout-user"].status
                == "bot_protected_format_valid"
            )
            assert by_url["https://linkedin.com/in/timeout-user"].points_awarded == 15
            # 40 + 7 + 5 + 15 = 67
            assert outcome.trust_signals.base_trust_score == 67
            assert len(outcome.ambiguities) == 2

            skipped = await verify_trust_signals(
                detected_links=["https://github.com/slow-user"],
                detected_emails=["sv@hust.edu.vn"],
                skip_live_check=True,
                http_client=mock_client,
            )
            assert all(v.status == "skipped_test_mode" for v in skipped.link_verifications)
            assert skipped.trust_signals.base_trust_score == 75

    asyncio.run(_run())
