"""Course enrollment business logic enforcing start-date deadlines and RBAC."""

from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.course import Course
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.user import User
from app.schemas.enrollment import (
    EnrolledStudentResponse,
    EnrollmentCourseSummary,
    EnrollmentResponse,
)
from app.services.course_service import current_utc_date, get_course_or_404


def _to_enrollment_response(enrollment: Enrollment) -> EnrollmentResponse:
    """Serialize an Enrollment ORM instance with embedded course summary."""
    return EnrollmentResponse(
        id=enrollment.id,
        student_id=enrollment.student_id,
        course_id=enrollment.course_id,
        status=enrollment.status,
        enrolled_at=enrollment.enrolled_at,
        updated_at=enrollment.updated_at,
        course=EnrollmentCourseSummary(
            id=enrollment.course.id,
            title=enrollment.course.title,
            code=enrollment.course.code,
            start_date=enrollment.course.start_date,
            instructor_name=enrollment.course.instructor.name,
        ),
    )


def _load_enrollment_or_404(db: Session, enrollment_id: int) -> Enrollment:
    """Fetch an enrollment with course, instructor, and student relationships."""
    enrollment = db.scalar(
        select(Enrollment)
        .options(
            joinedload(Enrollment.course).joinedload(Course.instructor),
            joinedload(Enrollment.student),
        )
        .where(Enrollment.id == enrollment_id)
    )
    if enrollment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment not found.",
        )
    return enrollment


def enroll_student(db: Session, student: User, course_id: int) -> EnrollmentResponse:
    """Enroll a student in a course if the course start date has not passed."""
    course = get_course_or_404(db, course_id)

    # Critical business rule: Enrollment must not be allowed after the course start date.
    if current_utc_date() > course.start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enrollment rejected: cannot enroll after the course start date.",
        )

    existing = db.scalar(
        select(Enrollment).where(
            Enrollment.student_id == student.id,
            Enrollment.course_id == course.id,
        )
    )
    if existing is not None and existing.status != EnrollmentStatus.DROPPED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Enrollment already exists with status '{existing.status.value}'.",
        )

    if course.capacity is not None:
        active_count = db.scalar(
            select(func.count(Enrollment.id)).where(
                Enrollment.course_id == course.id,
                Enrollment.status == EnrollmentStatus.ENROLLED,
            )
        ) or 0
        if active_count >= course.capacity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Course has reached its maximum enrollment capacity.",
            )

    if existing is not None:
        existing.status = EnrollmentStatus.ENROLLED
        existing.enrolled_at = datetime.now(timezone.utc)
        enrollment = existing
    else:
        enrollment = Enrollment(
            student_id=student.id,
            course_id=course.id,
            status=EnrollmentStatus.ENROLLED,
        )
        db.add(enrollment)

    db.commit()
    loaded = _load_enrollment_or_404(db, enrollment.id)
    return _to_enrollment_response(loaded)


def list_student_enrollments(db: Session, student: User) -> list[EnrollmentResponse]:
    """Return all enrollments and their statuses for the authenticated student."""
    enrollments = list(
        db.scalars(
            select(Enrollment)
            .options(joinedload(Enrollment.course).joinedload(Course.instructor))
            .where(Enrollment.student_id == student.id)
            .order_by(Enrollment.enrolled_at.desc(), Enrollment.id.desc())
        ).all()
    )
    return [_to_enrollment_response(enrollment) for enrollment in enrollments]


def get_enrollment_detail(db: Session, enrollment_id: int, user: User) -> EnrollmentResponse:
    """Return an enrollment if the caller is the enrolled student or the course instructor."""
    enrollment = _load_enrollment_or_404(db, enrollment_id)
    is_student_owner = enrollment.student_id == user.id
    is_course_instructor = enrollment.course.instructor_id == user.id
    if not (is_student_owner or is_course_instructor):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this enrollment.",
        )
    return _to_enrollment_response(enrollment)


def drop_student_enrollment(
    db: Session,
    enrollment_id: int,
    student: User,
) -> EnrollmentResponse:
    """Allow an enrolled student to drop their enrollment."""
    enrollment = _load_enrollment_or_404(db, enrollment_id)
    if enrollment.student_id != student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only drop your own enrollments.",
        )
    if enrollment.status == EnrollmentStatus.DROPPED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enrollment is already dropped.",
        )

    enrollment.status = EnrollmentStatus.DROPPED
    db.commit()
    db.refresh(enrollment)
    return _to_enrollment_response(enrollment)


def list_course_enrollments(
    db: Session,
    course_id: int,
    instructor: User,
) -> list[EnrolledStudentResponse]:
    """Return all student enrollments for a course owned by the instructor."""
    course = get_course_or_404(db, course_id)
    if course.instructor_id != instructor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view enrollments for this course.",
        )

    enrollments = list(
        db.scalars(
            select(Enrollment)
            .options(joinedload(Enrollment.student))
            .where(Enrollment.course_id == course_id)
            .order_by(Enrollment.enrolled_at.asc(), Enrollment.id.asc())
        ).all()
    )
    return [
        EnrolledStudentResponse(
            enrollment_id=enrollment.id,
            student_id=enrollment.student_id,
            student_name=enrollment.student.name,
            student_email=enrollment.student.email,
            status=enrollment.status,
            enrolled_at=enrollment.enrolled_at,
            updated_at=enrollment.updated_at,
        )
        for enrollment in enrollments
    ]


def update_enrollment_status(
    db: Session,
    enrollment_id: int,
    instructor: User,
    new_status: EnrollmentStatus,
) -> EnrollmentResponse:
    """Allow the course instructor to update a student's enrollment status."""
    enrollment = _load_enrollment_or_404(db, enrollment_id)
    if enrollment.course.instructor_id != instructor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to manage this enrollment.",
        )

    enrollment.status = new_status
    db.commit()
    db.refresh(enrollment)
    return _to_enrollment_response(enrollment)
