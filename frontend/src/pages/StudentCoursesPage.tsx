import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Lock,
  RefreshCw,
  Search,
  User as UserIcon,
  Users,
} from "lucide-react";
import { CourseDetailModal } from "../components/CourseDetailModal";
import { EnrollmentStatusBadge, EnrollmentWindowBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import { api, ApiError } from "../lib/api";
import { formatDate, getDaysUntilUtcDate, getTodayUtcIso } from "../lib/format";
import type { Course, Enrollment } from "../types/api";

export function StudentCoursesPage() {
  const toast = useToast();

  const [courses, setCourses] = useState<Course[]>([]);
  const [allCoursesSnapshot, setAllCoursesSnapshot] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [search, setSearch] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrollingCourseId, setEnrollingCourseId] = useState<number | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);

  const loadData = useCallback(async (searchQuery: string, onlyOpen: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const [filteredCourses, myEnrollments, allCourses] = await Promise.all([
        api.courses.list({
          available_only: onlyOpen,
          search: searchQuery.trim() || undefined,
        }),
        api.enrollments.my(),
        onlyOpen || searchQuery.trim()
          ? api.courses.list()
          : Promise.resolve(null),
      ]);
      setCourses(filteredCourses);
      setEnrollments(myEnrollments);
      setAllCoursesSnapshot(allCourses ?? filteredCourses);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load courses from the server.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData(search, availableOnly);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search, availableOnly, loadData]);

  const enrollmentByCourseId = useMemo(() => {
    const map = new Map<number, Enrollment>();
    for (const enrollment of enrollments) {
      map.set(enrollment.course_id, enrollment);
    }
    return map;
  }, [enrollments]);

  const stats = useMemo(() => {
    const openCount = allCoursesSnapshot.filter((c) => c.is_enrollment_open).length;
    const closedCount = allCoursesSnapshot.length - openCount;
    const activeEnrollments = enrollments.filter((e) => e.status === "ENROLLED").length;
    const completedEnrollments = enrollments.filter((e) => e.status === "COMPLETED").length;
    return { openCount, closedCount, activeEnrollments, completedEnrollments };
  }, [allCoursesSnapshot, enrollments]);

  async function handleEnroll(course: Course) {
    setEnrollingCourseId(course.id);
    try {
      const created = await api.enrollments.create(course.id);
      toast.success(
        "Enrolled successfully",
        `You are now enrolled in ${created.course.code} · ${created.course.title}.`,
      );
      setSelectedCourseId(null);
      await loadData(search, availableOnly);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Unable to complete enrollment.";
      toast.error("Enrollment rejected", message);
    } finally {
      setEnrollingCourseId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Available Courses</h1>
          <p className="page-subtitle">
            Browse dynamic course listings and enroll before each course&apos;s start date.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadData(search, availableOnly)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <Link to="/student/enrollments" className="btn btn-primary">
            <ClipboardList size={15} />
            My Enrollments
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Open for Enrollment</div>
            <div className="stat-value">{stats.openCount}</div>
          </div>
          <span className="stat-icon stat-icon-success">
            <BookOpen size={18} />
          </span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">My Active Courses</div>
            <div className="stat-value">{stats.activeEnrollments}</div>
          </div>
          <span className="stat-icon stat-icon-primary">
            <ClipboardList size={18} />
          </span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Completed</div>
            <div className="stat-value">{stats.completedEnrollments}</div>
          </div>
          <span className="stat-icon stat-icon-info">
            <CheckCircle2 size={18} />
          </span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Closed (Past Start)</div>
            <div className="stat-value">{stats.closedCount}</div>
          </div>
          <span className="stat-icon stat-icon-danger">
            <Lock size={18} />
          </span>
        </div>
      </div>

      <div className="rule-banner">
        <CalendarClock size={17} />
        <span>
          <strong>Enrollment rule:</strong> Enrollment is allowed on or before a course&apos;s
          start date (today UTC: <strong>{formatDate(getTodayUtcIso())}</strong>). Attempts after
          the start date are automatically rejected.
        </span>
      </div>

      <div className="toolbar">
        <div className="toolbar-search input-with-icon">
          <Search size={16} className="input-icon" />
          <input
            type="search"
            className="input"
            placeholder="Search by course title or code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search courses"
          />
        </div>

        <div className="toolbar-filters">
          <label className={`toggle-chip ${availableOnly ? "active" : ""}`}>
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            Open courses only
          </label>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="state-box">
          <span className="spinner spinner-lg" />
          <div className="state-title">Loading courses…</div>
          <div className="state-desc">Fetching live course data from the database.</div>
        </div>
      )}

      {!loading && !error && courses.length === 0 && (
        <div className="state-box">
          <span className="state-icon">
            <BookOpen size={22} />
          </span>
          <div className="state-title">No courses found</div>
          <div className="state-desc">
            {search.trim() || availableOnly
              ? "Try clearing your search or disabling the open-only filter."
              : "No instructors have published courses yet. Check back soon."}
          </div>
          {(search.trim() || availableOnly) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch("");
                setAvailableOnly(false);
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {!loading && !error && courses.length > 0 && (
        <div className="course-grid">
          {courses.map((course) => {
            const enrollment = enrollmentByCourseId.get(course.id);
            const isFull =
              course.capacity !== null && course.enrolled_count >= course.capacity;
            const daysUntilStart = getDaysUntilUtcDate(course.start_date);
            const fillPercent =
              course.capacity !== null
                ? Math.min(100, Math.round((course.enrolled_count / course.capacity) * 100))
                : 0;
            const isBusy = enrollingCourseId === course.id;
            const hasActiveOrFinal =
              enrollment !== undefined && enrollment.status !== "DROPPED";
            const canEnrollNow =
              course.is_enrollment_open && !isFull && !hasActiveOrFinal;

            return (
              <article
                key={course.id}
                className={`course-card ${!course.is_enrollment_open ? "course-card-closed" : ""}`}
              >
                <div className="course-card-top">
                  <span className="code-chip">{course.code}</span>
                  <EnrollmentWindowBadge isOpen={course.is_enrollment_open} isFull={isFull} />
                </div>

                <div>
                  <h2 className="course-title">{course.title}</h2>
                </div>

                <p className="course-desc">
                  {course.description?.trim() || "No description provided for this course."}
                </p>

                <div className="course-meta">
                  <div className="course-meta-row">
                    <span className="course-meta-label">
                      <UserIcon size={13} />
                      Instructor
                    </span>
                    <span style={{ fontWeight: 500 }}>{course.instructor_name}</span>
                  </div>

                  <div className="course-meta-row">
                    <span className="course-meta-label">
                      <CalendarClock size={13} />
                      Start Date
                    </span>
                    <span style={{ fontWeight: 500 }}>
                      {formatDate(course.start_date)}
                      {course.is_enrollment_open && daysUntilStart === 0 && (
                        <span style={{ color: "var(--warning)", marginLeft: 5, fontSize: 11.5 }}>
                          (Today)
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="course-meta-row">
                    <span className="course-meta-label">
                      <Users size={13} />
                      Enrollment
                    </span>
                    <span style={{ fontWeight: 500 }}>
                      {course.enrolled_count}
                      {course.capacity !== null ? ` / ${course.capacity}` : " enrolled"}
                    </span>
                  </div>

                  {course.capacity !== null && (
                    <div className="capacity-bar" aria-label="Course capacity">
                      <div
                        className={`capacity-bar-fill ${isFull ? "full" : ""}`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="course-card-footer">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedCourseId(course.id)}
                  >
                    Details
                  </button>

                  {hasActiveOrFinal && enrollment ? (
                    <EnrollmentStatusBadge status={enrollment.status} />
                  ) : canEnrollNow ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isBusy}
                      onClick={() => void handleEnroll(course)}
                    >
                      {isBusy && <span className="spinner" />}
                      {enrollment?.status === "DROPPED" ? "Re-enroll" : "Enroll Now"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled
                      title={
                        !course.is_enrollment_open
                          ? `Enrollment closed after ${formatDate(course.start_date)}`
                          : "Course capacity reached"
                      }
                    >
                      <Lock size={13} />
                      {!course.is_enrollment_open ? "Closed" : "Full"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedCourseId !== null && (
        <CourseDetailModal
          courseId={selectedCourseId}
          enrollment={enrollmentByCourseId.get(selectedCourseId)}
          canEnroll
          isEnrolling={enrollingCourseId === selectedCourseId}
          onEnroll={(course) => void handleEnroll(course)}
          onClose={() => setSelectedCourseId(null)}
        />
      )}
    </div>
  );
}
