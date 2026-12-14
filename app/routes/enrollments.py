"""Course enrollment endpoints protected by JWT and role-based access control."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_instructor, require_student
from app.models.user import User
from app.schemas.enrollment import (
    EnrollmentCreateRequest,
    EnrollmentResponse,
    EnrollmentStatusUpdateRequest,
)
from app.services.enrollment_service import (
    drop_student_enrollment,
    enroll_student,
    get_enrollment_detail,
    list_student_enrollments,
    update_enrollment_status,
)

router = APIRouter(prefix="/api/enrollments", tags=["Enrollments"])


@router.post(
    "",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Enroll in a course (STUDENT only)",
)
def create_enrollment(
    payload: EnrollmentCreateRequest,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> EnrollmentResponse:
    """Enroll the authenticated student in a course before or on its start date."""
    return enroll_student(db, student, payload.course_id)


@router.get(
    "/my",
    response_model=list[EnrollmentResponse],
    status_code=status.HTTP_200_OK,
    summary="View my enrolled courses and statuses (STUDENT only)",
)
def get_my_enrollments(
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> list[EnrollmentResponse]:
    """Return all course enrollments and statuses for the authenticated student."""
    return list_student_enrollments(db, student)


@router.get(
    "/{enrollment_id}",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_200_OK,
    summary="View a specific enrollment status",
)
def get_enrollment(
    enrollment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> EnrollmentResponse:
    """Return enrollment status for the enrolled student or the course instructor."""
    return get_enrollment_detail(db, enrollment_id, current_user)


@router.patch(
    "/{enrollment_id}/drop",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_200_OK,
    summary="Drop an enrolled course (STUDENT only)",
)
def drop_enrollment(
    enrollment_id: int,
    db: Session = Depends(get_db),
    student: User = Depends(require_student),
) -> EnrollmentResponse:
    """Allow the enrolled student to drop their course enrollment."""
    return drop_student_enrollment(db, enrollment_id, student)


@router.patch(
    "/{enrollment_id}/status",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a student's enrollment status (owning INSTRUCTOR only)",
)
def change_enrollment_status(
    enrollment_id: int,
    payload: EnrollmentStatusUpdateRequest,
    db: Session = Depends(get_db),
    instructor: User = Depends(require_instructor),
) -> EnrollmentResponse:
    """Allow the course instructor to manage a student's enrollment status."""
    return update_enrollment_status(db, enrollment_id, instructor, payload.status)
