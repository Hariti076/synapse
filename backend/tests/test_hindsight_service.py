from app.services.hindsight_service import HindsightService, HindsightUnavailableError
from app.core.config import Settings


def test_hindsight_not_silently_mocked_when_unconfigured():
    svc = HindsightService(
        Settings(
            hindsight_base_url="https://api.hindsight.ai",
            hindsight_api_key="",
        )
    )
    status = svc.status()
    assert status.configured is False
    assert status.connected is False
    assert "mock" not in status.message.lower() or "do not use a mock" in status.message.lower()
    try:
        svc.retain("should fail")
        assert False, "retain must raise when unconfigured"
    except HindsightUnavailableError as exc:
        assert "not configured" in str(exc).lower()


def test_hindsight_status_reports_unreachable_local():
    svc = HindsightService(
        Settings(
            hindsight_base_url="http://127.0.0.1:9",
            hindsight_api_key="",
        )
    )
    # Local URL without cloud key is considered configured for self-hosted mode
    assert svc.is_configured() is True
    status = svc.status()
    assert status.connected is False
    assert status.last_error or status.message
