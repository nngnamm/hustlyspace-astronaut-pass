"""Thread-safe in-memory sliding-window rate limiter for live Gemini AI calls."""

from __future__ import annotations

import math
import threading
import time
from collections import deque

from fastapi import Request


class SlidingWindowRateLimiter:
    """In-memory sliding-window limiter keyed by client IP."""

    def __init__(self, max_requests: int = 20, window_seconds: float = 3600.0) -> None:
        self.max_requests = max(1, max_requests)
        self.window_seconds = float(window_seconds)
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = {}

    def check_and_consume(self, client_ip: str) -> tuple[bool, int]:
        """Check quota for client_ip; consume a slot if allowed, else return Retry-After seconds."""
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            bucket = self._buckets.setdefault(client_ip, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                oldest = bucket[0]
                retry_after = max(1, int(math.ceil(oldest + self.window_seconds - now)))
                return False, retry_after

            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        """Clear all recorded request timestamps."""
        with self._lock:
            self._buckets.clear()


def extract_client_ip(request: Request) -> str:
    """Resolve client IP respecting X-Forwarded-For behind Render's reverse proxy."""
    forwarded_for = request.headers.get("x-forwarded-for", "").strip()
    if forwarded_for:
        first_ip = forwarded_for.split(",", 1)[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"
