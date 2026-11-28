import os
from collections import defaultdict
from unittest.mock import MagicMock

os.environ["DATABASE_URL"] = "sqlite:///./test_reponexus.db"
os.environ["APP_ENV"] = "test"
os.environ["SECRET_KEY"] = "test-secret-key-must-be-at-least-32-bytes-long"
os.environ["GEMINI_API_KEY"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.auth.passwords import hash_password
from app.auth.tokens import create_access_token
from app.db import get_db
from app.main import app
from app.models import Base, User, Workspace


class FakeRedis:
    def __init__(self):
        self.store: dict[str, str] = {}
        self.counters: dict[str, int] = defaultdict(int)

    def ping(self):
        return True

    def setex(self, key: str, ttl: int, val: str):
        self.store[key] = val

    def get(self, key: str):
        return self.store.get(key)

    def getdel(self, key: str):
        return self.store.pop(key, None)

    def delete(self, key: str):
        self.store.pop(key, None)

    def incr(self, key: str) -> int:
        self.counters[key] += 1
        return self.counters[key]

    def expire(self, key: str, ttl: int):
        pass

    def ttl(self, key: str) -> int:
        return 60


@pytest.fixture(scope="function")
def db_session(tmp_path):
    db_file = tmp_path / "test.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    testing_session = sessionmaker(
        bind=engine, autoflush=False, autocommit=False,
    )
    session = testing_session()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture(scope="function")
def fake_redis(monkeypatch):
    fr = FakeRedis()
    monkeypatch.setattr("app.security.rate_limit.get_redis_client", lambda: fr)
    monkeypatch.setattr("app.auth.oauth.get_redis_client", lambda: fr)
    return fr


@pytest.fixture(scope="function")
def client(db_session, fake_redis, monkeypatch):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(
        "app.engines.vector_store.delete_by_scope", MagicMock(),
    )
    monkeypatch.setattr(
        "app.tasks.analyze_snapshot.analyze_snapshot_task.delay",
        MagicMock(return_value=MagicMock(id="mock-celery-task-id")),
    )
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def create_verified_user(
    db_session,
    email="user@example.com",
    password="super-strong-password-123",
) -> tuple[User, Workspace, dict[str, str]]:
    user = User(
        email=email,
        password_hash=hash_password(password),
        full_name="Test User",
        is_email_verified=True,
    )
    db_session.add(user)
    db_session.flush()
    ws = Workspace(
        owner_id=user.id,
        name="Personal Workspace",
        slug="personal-workspace",
    )
    db_session.add(ws)
    db_session.commit()
    db_session.refresh(user)
    db_session.refresh(ws)
    token = create_access_token(user.id)
    return user, ws, {"Authorization": f"Bearer {token}"}
