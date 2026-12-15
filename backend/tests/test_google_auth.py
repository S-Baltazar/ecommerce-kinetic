from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import settings
from app.models.user import User, UserRole
from app.routers import auth as auth_router
from app.security import hash_password


def test_google_auth_returns_503_when_unconfigured(
    client: TestClient, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "")
    res = client.post("/auth/google", json={"credential": "dummy-token"})
    assert res.status_code == 503


def test_google_auth_rejects_invalid_token(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")

    def fake_verify(token, request, audience, **_kwargs):
        raise ValueError("Invalid token")

    monkeypatch.setattr(auth_router.google_id_token, "verify_oauth2_token", fake_verify)
    res = client.post("/auth/google", json={"credential": "bad-token"})
    assert res.status_code == 401


def test_google_auth_rejects_unverified_email(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")

    def fake_verify(token, request, audience, **_kwargs):
        return {
            "sub": "google-sub-123",
            "email": "unverified@gmail.com",
            "email_verified": False,
            "name": "Unverified User",
        }

    monkeypatch.setattr(auth_router.google_id_token, "verify_oauth2_token", fake_verify)
    res = client.post("/auth/google", json={"credential": "unverified-token"})
    assert res.status_code == 401


def test_google_auth_registers_new_user_and_guards_password_login(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")

    def fake_verify(token, request, audience, **_kwargs):
        assert audience == "test-client-id.apps.googleusercontent.com"
        return {
            "sub": "google-sub-999",
            "email": "GoogleUser@Gmail.com",
            "email_verified": True,
            "name": "Google User",
        }

    monkeypatch.setattr(auth_router.google_id_token, "verify_oauth2_token", fake_verify)
    res = client.post("/auth/google", json={"credential": "valid-google-token"})
    assert res.status_code == 200
    data = res.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"]

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    me_data = me.json()
    assert me_data["email"] == "googleuser@gmail.com"
    assert me_data["full_name"] == "Google User"
    assert me_data["auth_provider"] == "google"

    user = db_session.query(User).filter(User.email == "googleuser@gmail.com").first()
    assert user is not None
    assert user.password_hash is None
    assert user.google_sub == "google-sub-999"

    # Attempting local password login for a Google-only user must return 401 cleanly
    login_res = client.post(
        "/auth/login",
        json={"email": "googleuser@gmail.com", "password": "any-password"},
    )
    assert login_res.status_code == 401


def test_google_auth_links_existing_local_account(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    local_user = User(
        email="existing@example.com",
        password_hash=hash_password("Secret123!"),
        full_name="Existing User",
        role=UserRole.CUSTOMER,
        is_active=True,
    )
    db_session.add(local_user)
    db_session.commit()
    db_session.refresh(local_user)

    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")

    def fake_verify(token, request, audience, **_kwargs):
        return {
            "sub": "google-sub-linked",
            "email": "existing@example.com",
            "email_verified": True,
            "name": "Existing User",
        }

    monkeypatch.setattr(auth_router.google_id_token, "verify_oauth2_token", fake_verify)
    res = client.post("/auth/google", json={"credential": "valid-google-token"})
    assert res.status_code == 200

    db_session.refresh(local_user)
    assert local_user.google_sub == "google-sub-linked"
    assert local_user.auth_provider == "local"
