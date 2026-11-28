import pytest
from pydantic import ValidationError

from app.config import Settings


@pytest.mark.parametrize(
    "secret",
    [
        "short",
        "change-me-to-a-random-64-char-hex-string",
        "replace-with-a-random-64-char-hex-string-min-32-bytes",
    ],
)
def test_production_rejects_placeholder_secrets(secret: str) -> None:
    with pytest.raises(ValidationError, match="SECRET_KEY must be at least 32 bytes"):
        Settings(_env_file=None, APP_ENV="production", SECRET_KEY=secret)
