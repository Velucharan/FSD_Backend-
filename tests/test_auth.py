"""Tests for user registration, login, JWT validation, and endpoint protection."""

from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_register_and_login_student_and_instructor(client: TestClient) -> None:
    """Both STUDENT and INSTRUCTOR roles can register and log in with JWT tokens."""
    student_headers, student = register_and_get_headers(
        client,
        name="Alice Student",
        email="alice@example.com",
        role="STUDENT",
    )
    assert student["role"] == "STUDENT"
    assert "password" not in student
    assert "password_hash" not in student

    instructor_headers, instructor = register_and_get_headers(
        client,
        name="Dr. Bob",
        email="bob@example.com",
        role="INSTRUCTOR",
    )
    assert instructor["role"] == "INSTRUCTOR"

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass123!"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["email"] == "alice@example.com"
    assert login_resp.json()["token_type"] == "bearer"

    me_resp = client.get("/api/auth/me", headers=student_headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@example.com"

    me_instructor = client.get("/api/auth/me", headers=instructor_headers)
    assert me_instructor.status_code == 200
    assert me_instructor.json()["role"] == "INSTRUCTOR"


def test_duplicate_email_and_invalid_login_rejected(client: TestClient) -> None:
    """Duplicate registration returns 409 and bad credentials return 401."""
    register_and_get_headers(
        client,
        name="Alice",
        email="alice@example.com",
        role="STUDENT",
    )
    dup_resp = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Two",
            "email": "ALICE@example.com",
            "password": "AnotherPassword123",
            "role": "STUDENT",
        },
    )
    assert dup_resp.status_code == 409

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401


def test_root_and_health_endpoints(client: TestClient) -> None:
    """Root and health endpoints are publicly reachable for live deployment checks."""
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert root_resp.json()["status"] == "ok"

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert health_resp.json()["status"] == "ok"


def test_protected_apis_require_valid_jwt(client: TestClient) -> None:
    """All course, enrollment, and profile APIs reject missing or tampered JWTs."""
    endpoints = [
        ("GET", "/api/auth/me"),
        ("GET", "/api/courses"),
        ("POST", "/api/courses"),
        ("GET", "/api/courses/my"),
        ("GET", "/api/courses/1"),
        ("POST", "/api/enrollments"),
        ("GET", "/api/enrollments/my"),
    ]
    for method, path in endpoints:
        unauth_resp = client.request(method, path)
        assert unauth_resp.status_code == 401, f"{method} {path} should require JWT"

        bad_token_resp = client.request(
            method,
            path,
            headers={"Authorization": "Bearer invalid.jwt.token"},
        )
        assert bad_token_resp.status_code == 401
