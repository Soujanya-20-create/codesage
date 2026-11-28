from app.auth.oauth import resolve_oauth_user
from app.auth.passwords import hash_password
from app.models import User


def test_register_verify_login_refresh_logout(client, db_session, monkeypatch):
    sent_tokens = []
    monkeypatch.setattr(
        "app.api.v1.auth.send_verification_email",
        lambda to, tok: sent_tokens.append(tok),
    )

    r = client.post("/api/v1/auth/register", json={
        "email": "alice@example.com",
        "password": "very-secure-password-123",
        "full_name": "Alice",
    })
    assert r.status_code == 201
    assert len(sent_tokens) == 1

    # Unverified login blocked
    r_unv = client.post("/api/v1/auth/login", json={
        "email": "alice@example.com",
        "password": "very-secure-password-123",
    })
    assert r_unv.status_code == 403

    # Verify email
    r_ver = client.post(
        "/api/v1/auth/verify-email", json={"token": sent_tokens[0]},
    )
    assert r_ver.status_code == 200

    # Login succeeds
    r_log = client.post("/api/v1/auth/login", json={
        "email": "alice@example.com",
        "password": "very-secure-password-123",
    })
    assert r_log.status_code == 200
    assert "access_token" in r_log.json()

    # Refresh rotates
    r_ref = client.post("/api/v1/auth/refresh")
    assert r_ref.status_code == 200

    # Logout revokes
    r_out = client.post("/api/v1/auth/logout")
    assert r_out.status_code == 200
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_oauth_only_user_cannot_password_login(client, db_session):
    user = User(
        email="oauth@example.com",
        password_hash=None,
        full_name="OAuth",
        is_email_verified=True,
    )
    db_session.add(user)
    db_session.commit()
    resp = client.post("/api/v1/auth/login", json={
        "email": "oauth@example.com",
        "password": "anything-123456",
    })
    assert resp.status_code == 401


def test_oauth_prehijack_guard_clears_unverified_password(db_session):
    attacker_user = User(
        email="victim@example.com",
        password_hash=hash_password("attacker-password-123"),
        full_name="Attacker",
        is_email_verified=False,
    )
    db_session.add(attacker_user)
    db_session.commit()

    resolved = resolve_oauth_user(
        db_session,
        provider="google",
        provider_user_id="sub-123",
        email="victim@example.com",
        email_verified=True,
        full_name="Victim",
        avatar_url=None,
    )
    assert resolved.id == attacker_user.id
    assert resolved.is_email_verified is True
    assert resolved.password_hash is None
