"""Course management business logic backed by SQLAlchemy database persistence."""

from datetime import date, datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.course import Course
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.user import User
from app.schemas.course import CourseCreateRequest, CourseResponse, CourseUpdateRequest


def current_utc_date() -> date:
    """Return today's UTC date for consistent deadline comparisons."""
    return datetime.now(timezone.utc).date()


def _active_enrollment_counts(db: Session, course_ids: list[int]) -> dict[int, int]:
    """Fetch active ENROLLED counts per course from the database."""
    if not course_ids:
        return {}
    rows = db.execute(
        select(Enrollment.course_id, func.count(Enrollment.id))
        .where(
            Enrollment.course_id.in_(course_ids),
            Enrollment.status == EnrollmentStatus.ENROLLED,
        )
        .group_by(Enrollment.course_id)
    ).all()
    return {course_id: count for course_id, count in rows}


def _to_course_response(course: Course, enrolled_count: int, today: date) -> CourseResponse:
    """Serialize a Course ORM instance into a CourseResponse DTO."""
    return CourseResponse(
        id=course.id,
        title=course.title,
        code=course.code,
        description=course.description,
        start_date=course.start_date,
        capacity=course.capacity,
        instructor_id=course.instructor_id,
        instructor_name=course.instructor.name,
        enrolled_count=enrolled_count,
        is_enrollment_open=today <= course.start_date,
        created_at=course.created_at,
        updated_at=course.updated_at,
    )


def create_course(db: Session, instructor: User, payload: CourseCreateRequest) -> CourseResponse:
    """Persist a new course owned by the authenticated instructor."""
    existing = db.scalar(select(Course).where(Course.code == payload.code))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A course with code '{payload.code}' already exists.",
        )

    course = Course(
        title=payload.title,
        code=payload.code,
        description=payload.description,
        start_date=payload.start_date,
        capacity=payload.capacity,
        instructor_id=instructor.id,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return _to_course_response(course, enrolled_count=0, today=current_utc_date())


def list_courses(
    db: Session,
    *,
    available_only: bool = False,
    search: str | None = None,
    instructor_id: int | None = None,
) -> list[CourseResponse]:
    """Fetch courses dynamically from the database with optional filters."""
    today = current_utc_date()
    stmt = select(Course).options(joinedload(Course.instructor))

    if instructor_id is not None:
        stmt = stmt.where(Course.instructor_id == instructor_id)
    if available_only:
        stmt = stmt.where(Course.start_date >= today)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(or_(Course.title.ilike(pattern), Course.code.ilike(pattern)))

    stmt = stmt.order_by(Course.start_date.asc(), Course.id.asc())
    courses = list(db.scalars(stmt).all())
    counts = _active_enrollment_counts(db, [course.id for course in courses])
    return [
        _to_course_response(course, counts.get(course.id, 0), today)
        for course in courses
    ]


def get_course_or_404(db: Session, course_id: int) -> Course:
    """Load a course with its instructor or raise 404 if not found."""
    course = db.scalar(
        select(Course)
        .options(joinedload(Course.instructor))
        .where(Course.id == course_id)
    )
    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found.",
        )
    return course


def get_course_detail(db: Session, course_id: int) -> CourseResponse:
    """Return dynamic course details from the database."""
    course = get_course_or_404(db, course_id)
    counts = _active_enrollment_counts(db, [course.id])
    return _to_course_response(course, counts.get(course.id, 0), current_utc_date())


def _require_course_owner(course: Course, instructor: User) -> None:
    """Ensure only the owning instructor can modify or inspect private course data."""
    if course.instructor_id != instructor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to manage this course.",
        )


def update_course(
    db: Session,
    course_id: int,
    instructor: User,
    payload: CourseUpdateRequest,
) -> CourseResponse:
    """Update course details in the database after verifying instructor ownership."""
    course = get_course_or_404(db, course_id)
    _require_course_owner(course, instructor)

    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"] != course.code:
        duplicate = db.scalar(select(Course).where(Course.code == updates["code"]))
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A course with code '{updates['code']}' already exists.",
            )

    for field, value in updates.items():
        setattr(course, field, value)

    db.commit()
    db.refresh(course)
    counts = _active_enrollment_counts(db, [course.id])
    return _to_course_response(course, counts.get(course.id, 0), current_utc_date())


def delete_course(db: Session, course_id: int, instructor: User) -> None:
    """Delete a course from the database after verifying instructor ownership."""
    course = get_course_or_404(db, course_id)
    _require_course_owner(course, instructor)
    db.delete(course)
    db.commit()
