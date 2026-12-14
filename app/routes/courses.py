"""Course management and discovery endpoints protected by JWT and RBAC."""

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_instructor
from app.models.user import User
from app.schemas.course import (
    CourseCreateRequest,
    CourseResponse,
    CourseUpdateRequest,
)
from app.schemas.enrollment import EnrolledStudentResponse
from app.services.course_service import (
    create_course,
    delete_course,
    get_course_detail,
    list_courses,
    update_course,
)
from app.services.enrollment_service import list_course_enrollments

router = APIRouter(prefix="/api/courses", tags=["Courses"])


@router.post(
    "",
    response_model=CourseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new course (INSTRUCTOR only)",
)
def create_new_course(
    payload: CourseCreateRequest,
    db: Session = Depends(get_db),
    instructor: User = Depends(require_instructor),
) -> CourseResponse:
    """Allow an instructor to create a course with a start date."""
    return create_course(db, instructor, payload)


@router.get(
    "/my",
    response_model=list[CourseResponse],
    status_code=status.HTTP_200_OK,
    summary="List courses created by the logged-in instructor",
)
def get_my_courses(
    db: Session = Depends(get_db),
    instructor: User = Depends(require_instructor),
) -> list[CourseResponse]:
    """Return courses owned by the authenticated instructor."""
    return list_courses(db, instructor_id=instructor.id)


@router.get(
    "",
    response_model=list[CourseResponse],
    status_code=status.HTTP_200_OK,
    summary="List all courses dynamically from the database",
)
def get_all_courses(
    available_only: bool = Query(
        default=False,
        description="When true, only return courses whose start date has not passed.",
    ),
    search: str | None = Query(
        default=None,
        description="Optional filter matching course title or code.",
    ),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[CourseResponse]:
    """Fetch courses dynamically for authenticated students and instructors."""
    return list_courses(db, available_only=available_only, search=search)


@router.get(
    "/{course_id}",
    response_model=CourseResponse,
    status_code=status.HTTP_200_OK,
    summary="Get dynamic details for a single course",
)
def get_course(
    course_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> CourseResponse:
    """Fetch dynamic course details by ID for authenticated users."""
    return get_course_detail(db, course_id)


@router.put(
    "/{course_id}",
    response_model=CourseResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a course (owning INSTRUCTOR only)",
)
@router.patch(
    "/{course_id}",
    response_model=CourseResponse,
    status_code=status.HTTP_200_OK,
    summary="Partially update a course (owning INSTRUCTOR only)",
)
def modify_course(
    course_id: int,
    payload: CourseUpdateRequest,
    db: Session = Depends(get_db),
    instructor: User = Depends(require_instructor),
) -> CourseResponse:
    """Update course details in the database if owned by the instructor."""
    return update_course(db, course_id, instructor, payload)


@router.delete(
    "/{course_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a course (owning INSTRUCTOR only)",
)
def remove_course(
    course_id: int,
    db: Session = Depends(get_db),
    instructor: User = Depends(require_instructor),
) -> Response:
    """Delete a course from the database if owned by the instructor."""
    delete_course(db, course_id, instructor)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{course_id}/enrollments",
    response_model=list[EnrolledStudentResponse],
    status_code=status.HTTP_200_OK,
    summary="View enrolled students for a course (owning INSTRUCTOR only)",
)
def get_course_enrolled_students(
    course_id: int,
    db: Session = Depends(get_db),
    instructor: User = Depends(require_instructor),
) -> list[EnrolledStudentResponse]:
    """List students enrolled in the instructor's course."""
    return list_course_enrollments(db, course_id, instructor)
