"""In-memory sliding-window limiter for public forms.

Client addresses are kept only as salted hashes, in memory, for the length of the window.
Limits are per process: run a single API worker or move this to a shared store before scaling.
"""

import hashlib
import secrets
import threading
import time
from collections import deque


class RateLimiter:
    def __init__(self, limit: int, window_seconds: float) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._salt = secrets.token_bytes(16)
        self._hits: dict[str, deque[float]] = {}
        self._last_sweep = time.monotonic()
        self._lock = threading.Lock()

    def allow(self, client: str) -> bool:
        key = hashlib.sha256(self._salt + client.encode()).hexdigest()
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            if now - self._last_sweep >= self.window_seconds:
                self._sweep(cutoff)
                self._last_sweep = now
            hits = self._hits.setdefault(key, deque())
            while hits and hits[0] <= cutoff:
                hits.popleft()
            if len(hits) >= self.limit:
                return False
            hits.append(now)
            return True

    def _sweep(self, cutoff: float) -> None:
        """Forget clients whose hits are all older than the window."""
        for key in list(self._hits):
            hits = self._hits[key]
            while hits and hits[0] <= cutoff:
                hits.popleft()
            if not hits:
                del self._hits[key]
