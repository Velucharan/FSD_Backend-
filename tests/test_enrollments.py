"""Tests for enrollment deadline enforcement, status tracking, and instructor management."""

from datetime import date, datetime, timedelta, timezone
from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_enrollment_rejected_after_course_start_date(client: TestClient) -> None:
    """CRITICAL RULE: Enrollment attempts after course start date must be rejected."""
    inst_headers, _ = register_and_get_headers(
        client,
        name="Prof. Rao",
        email="rao@example.com",
        role="INSTRUCTOR",
    )
    student_headers, _ = register_and_get_headers(
        client,
        name="Kiran",
        email="kiran@example.com",
        role="STUDENT",
    )

    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    past_course = client.post(
        "/api/courses",
        headers=inst_headers,
        json={
            "title": "Database Systems",
            "code": "DB101",
            "start_date": yesterday,
        },
    ).json()

    enroll_resp = client.post(
        "/api/enrollments",
        headers=student_headers,
        json={"course_id": past_course["id"]},
    )
    assert enroll_resp.status_code == 400
    assert "start date" in enroll_resp.json()["detail"].lower()

    # Confirm nothing was persisted to DB
    my_enrollments = client.get("/api/enrollments/my", headers=student_headers).json()
    assert my_enrollments == []


def test_student_enrollment_lifecycle_and_instructor_view(client: TestClient) -> None:
    """Students can enroll before/on start date, view status, drop, and instructors manage enrollments."""
    inst_headers, _ = register_and_get_headers(
        client,
        name="Prof. Mehta",
        email="mehta@example.com",
        role="INSTRUCTOR",
    )
    s1_headers, s1 = register_and_get_headers(
        client,
        name="Student A",
        email="studenta@example.com",
        role="STUDENT",
    )
    s2_headers, _ = register_and_get_headers(
        client,
        name="Student B",
        email="studentb@example.com",
        role="STUDENT",
    )

    today_str = datetime.now(timezone.utc).date().isoformat()
    course = client.post(
        "/api/courses",
        headers=inst_headers,
        json={
            "title": "Python Web APIs",
            "code": "PY301",
            "start_date": today_str,
            "capacity": 1,
        },
    ).json()

    # Instructors cannot enroll as students
    assert (
        client.post(
            "/api/enrollments",
            headers=inst_headers,
            json={"course_id": course["id"]},
        ).status_code
        == 403
    )

    # Student A enrolls on the start date (allowed; strictly after start date is rejected)
    enroll_resp = client.post(
        "/api/enrollments",
        headers=s1_headers,
        json={"course_id": course["id"]},
    )
    assert enroll_resp.status_code == 201, enroll_resp.text
    enrollment = enroll_resp.json()
    assert enrollment["status"] == "ENROLLED"
    assert enrollment["course"]["code"] == "PY301"

    # Duplicate enrollment rejected
    dup_resp = client.post(
        "/api/enrollments",
        headers=s1_headers,
        json={"course_id": course["id"]},
    )
    assert dup_resp.status_code == 409

    # Capacity reached -> Student B rejected
    cap_resp = client.post(
        "/api/enrollments",
        headers=s2_headers,
        json={"course_id": course["id"]},
    )
    assert cap_resp.status_code == 400
    assert "capacity" in cap_resp.json()["detail"].lower()

    # Student A views enrolled courses & status
    my_list = client.get("/api/enrollments/my", headers=s1_headers)
    assert my_list.status_code == 200
    assert len(my_list.json()) == 1
    assert my_list.json()[0]["status"] == "ENROLLED"

    # Student B cannot view Student A's enrollment or instructor roster
    assert (
        client.get(f"/api/enrollments/{enrollment['id']}", headers=s2_headers).status_code == 403
    )
    assert (
        client.get(f"/api/courses/{course['id']}/enrollments", headers=s1_headers).status_code
        == 403
    )

    # Instructor views enrolled students
    roster_resp = client.get(f"/api/courses/{course['id']}/enrollments", headers=inst_headers)
    assert roster_resp.status_code == 200
    roster = roster_resp.json()
    assert len(roster) == 1
    assert roster[0]["student_id"] == s1["id"]
    assert roster[0]["student_email"] == "studenta@example.com"
    assert roster[0]["status"] == "ENROLLED"

    # Instructor updates enrollment status
    status_resp = client.patch(
        f"/api/enrollments/{enrollment['id']}/status",
        headers=inst_headers,
        json={"status": "COMPLETED"},
    )
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "COMPLETED"

    # Student A can drop and re-enroll before start date
    drop_resp = client.patch(
        f"/api/enrollments/{enrollment['id']}/drop",
        headers=s1_headers,
    )
    assert drop_resp.status_code == 200
    assert drop_resp.json()["status"] == "DROPPED"

    # Course enrolled_count reflects DB state (0 active enrollments after drop)
    course_detail = client.get(f"/api/courses/{course['id']}", headers=s1_headers).json()
    assert course_detail["enrolled_count"] == 0

    # Student B can now enroll since seat opened
    s2_enroll = client.post(
        "/api/enrollments",
        headers=s2_headers,
        json={"course_id": course["id"]},
    )
    assert s2_enroll.status_code == 201
