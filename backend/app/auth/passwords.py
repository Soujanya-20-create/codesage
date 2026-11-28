from pwdlib import PasswordHash

_hasher = PasswordHash.recommended()


def validate_password_strength(password: str) -> None:
    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters long")


def hash_password(plain: str) -> str:
    validate_password_strength(plain)
    return _hasher.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return _hasher.verify(plain, hashed)
