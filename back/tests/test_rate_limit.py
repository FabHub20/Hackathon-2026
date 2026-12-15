from app.services.rate_limit import RateLimiter


def test_limit_applies_per_client() -> None:
    limiter = RateLimiter(limit=2, window_seconds=3600)

    assert limiter.allow("198.51.100.1")
    assert limiter.allow("198.51.100.1")
    assert not limiter.allow("198.51.100.1")
    assert limiter.allow("198.51.100.2")


def test_hits_expire_with_the_window() -> None:
    limiter = RateLimiter(limit=1, window_seconds=0)

    assert limiter.allow("198.51.100.1")
    assert limiter.allow("198.51.100.1")


def test_client_addresses_are_not_stored_in_clear() -> None:
    limiter = RateLimiter(limit=1, window_seconds=3600)
    limiter.allow("198.51.100.1")

    assert "198.51.100.1" not in repr(vars(limiter))
