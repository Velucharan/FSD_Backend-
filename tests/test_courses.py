"""Tests for instructor course management and role-based access control."""

from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_instructor_creates_updates_and_deletes_course(client: TestClient) -> None:
    """Instructor can create, list, update, and delete courses persisted in DB."""
    instructor_headers, _ = register_and_get_headers(
        client,
        name="Prof. Sharma",
        email="sharma@example.com",
        role="INSTRUCTOR",
    )
    future_date = (datetime.now(timezone.utc).date() + timedelta(days=10)).isoformat()

    create_resp = client.post(
        "/api/courses",
        headers=instructor_headers,
        json={
            "title": "Full Stack Backend Engineering",
            "code": "fsd-23",
            "description": "FastAPI, SQL, and JWT architecture",
            "start_date": future_date,
            "capacity": 30,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    course = create_resp.json()
    assert course["code"] == "FSD-23"
    assert course["is_enrollment_open"] is True
    course_id = course["id"]

    # Duplicate code is rejected
    dup_resp = client.post(
        "/api/courses",
        headers=instructor_headers,
        json={
            "title": "Duplicate Course",
            "code": "FSD-23",
            "start_date": future_date,
        },
    )
    assert dup_resp.status_code == 409

    # Instructor's own courses endpoint reflects DB state
    my_courses = client.get("/api/courses/my", headers=instructor_headers)
    assert my_courses.status_code == 200
    assert len(my_courses.json()) == 1

    # Update course
    update_resp = client.patch(
        f"/api/courses/{course_id}",
        headers=instructor_headers,
        json={"title": "Advanced Backend Engineering", "capacity": 40},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["title"] == "Advanced Backend Engineering"
    assert update_resp.json()["capacity"] == 40

    # Delete course
    del_resp = client.delete(f"/api/courses/{course_id}", headers=instructor_headers)
    assert del_resp.status_code == 204
    assert client.get(f"/api/courses/{course_id}", headers=instructor_headers).status_code == 404


def test_course_rbac_and_dynamic_filtering(client: TestClient) -> None:
    """Students cannot mutate courses; other instructors cannot manage someone else's course."""
    inst1_headers, _ = register_and_get_headers(
        client,
        name="Instructor One",
        email="inst1@example.com",
        role="INSTRUCTOR",
    )
    inst2_headers, _ = register_and_get_headers(
        client,
        name="Instructor Two",
        email="inst2@example.com",
        role="INSTRUCTOR",
    )
    student_headers, _ = register_and_get_headers(
        client,
        name="Student One",
        email="stud1@example.com",
        role="STUDENT",
    )

    past_date = (datetime.now(timezone.utc).date() - timedelta(days=2)).isoformat()
    future_date = (datetime.now(timezone.utc).date() + timedelta(days=5)).isoformat()

    c1 = client.post(
        "/api/courses",
        headers=inst1_headers,
        json={"title": "Past Course", "code": "PAST101", "start_date": past_date},
    ).json()
    c2 = client.post(
        "/api/courses",
        headers=inst1_headers,
        json={"title": "Upcoming Course", "code": "UP202", "start_date": future_date},
    ).json()

    # Student cannot create, update, or delete
    assert (
        client.post(
            "/api/courses",
            headers=student_headers,
            json={"title": "Illegal", "code": "NO101", "start_date": future_date},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/courses/{c2['id']}",
            headers=student_headers,
            json={"title": "Hacked"},
        ).status_code
        == 403
    )
    assert client.delete(f"/api/courses/{c2['id']}", headers=student_headers).status_code == 403

    # Second instructor cannot modify or delete first instructor's course
    assert (
        client.put(
            f"/api/courses/{c2['id']}",
            headers=inst2_headers,
            json={
                "title": "Hijack",
                "code": "UP202",
                "start_date": future_date,
            },
        ).status_code
        == 403
    )
    assert client.delete(f"/api/courses/{c2['id']}", headers=inst2_headers).status_code == 403

    # Dynamic course listing and available_only filter
    all_courses = client.get("/api/courses", headers=student_headers).json()
    assert len(all_courses) == 2

    open_courses = client.get("/api/courses?available_only=true", headers=student_headers).json()
    assert len(open_courses) == 1
    assert open_courses[0]["id"] == c2["id"]
    assert open_courses[0]["is_enrollment_open"] is True

    past_detail = client.get(f"/api/courses/{c1['id']}", headers=student_headers).json()
    assert past_detail["is_enrollment_open"] is False
