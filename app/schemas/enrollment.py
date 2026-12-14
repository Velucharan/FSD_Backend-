"""Pydantic schemas for course enrollments and status management."""

from datetime import date, datetime
from pydantic import BaseModel, EmailStr

from app.models.enrollment import EnrollmentStatus


class EnrollmentCreateRequest(BaseModel):
    """Payload for a student enrolling in a course."""

    course_id: int


class EnrollmentStatusUpdateRequest(BaseModel):
    """Payload for an instructor updating an enrollment status."""

    status: EnrollmentStatus


class EnrollmentCourseSummary(BaseModel):
    """Embedded course summary included in student enrollment views."""

    id: int
    title: str
    code: str
    start_date: date
    instructor_name: str


class EnrollmentResponse(BaseModel):
    """Enrollment details and status returned to students or instructors."""

    id: int
    student_id: int
    course_id: int
    status: EnrollmentStatus
    enrolled_at: datetime
    updated_at: datetime
    course: EnrollmentCourseSummary


class EnrolledStudentResponse(BaseModel):
    """Student enrollment details returned to a course instructor."""

    enrollment_id: int
    student_id: int
    student_name: str
    student_email: EmailStr
    status: EnrollmentStatus
    enrolled_at: datetime
    updated_at: datetime
