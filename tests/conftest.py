import pytest
from pytest_homeassistant_custom_component.common import async_mock_service  # noqa: F401


@pytest.fixture(autouse=True)
def _custom(enable_custom_integrations):
    return
