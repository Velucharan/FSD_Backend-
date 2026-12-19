import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { EnrollmentStatusBadge, EnrollmentWindowBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import { api, ApiError } from "../lib/api";
import { formatDate, formatDateTime, getInitials } from "../lib/format";
import type { Course, EnrolledStudent, EnrollmentStatus } from "../types/api";

const STATUS_OPTIONS: EnrollmentStatus[] = ["ENROLLED", "COMPLETED", "DROPPED", "REJECTED"];

export function InstructorCourseEnrollmentsPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const numericCourseId = Number(courseId);
  const toast = useToast();

  const [course, setCourse] = useState<Course | null>(null);
  const [roster, setRoster] = useState<EnrolledStudent[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | EnrollmentStatus>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    if (!Number.isInteger(numericCourseId) || numericCourseId <= 0) {
      setError("Invalid course ID.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [courseData, rosterData] = await Promise.all([
        api.courses.get(numericCourseId),
        api.courses.enrollments(numericCourseId),
      ]);
      setCourse(courseData);
      setRoster(rosterData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load enrolled students for this course.",
      );
    } finally {
      setLoading(false);
    }
  }, [numericCourseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRoster = useMemo(() => {
    const query = search.trim().toLowerCase();
    return roster.filter((student) => {
      const matchesStatus = statusFilter === "ALL" || student.status === statusFilter;
      const matchesQuery =
        !query ||
        student.student_name.toLowerCase().includes(query) ||
        student.student_email.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [roster, search, statusFilter]);

  const counts = useMemo(() => {
    const map: Record<"ALL" | EnrollmentStatus, number> = {
      ALL: roster.length,
      ENROLLED: 0,
      COMPLETED: 0,
      DROPPED: 0,
      REJECTED: 0,
    };
    for (const item of roster) {
      map[item.status] += 1;
    }
    return map;
  }, [roster]);

  async function handleStatusChange(enrollment: EnrolledStudent, newStatus: EnrollmentStatus) {
    if (enrollment.status === newStatus) return;
    setUpdatingId(enrollment.enrollment_id);
    try {
      await api.enrollments.updateStatus(enrollment.enrollment_id, newStatus);
      toast.success(
        "Status updated",
        `${enrollment.student_name} is now marked as ${newStatus}.`,
      );
      await loadData();
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Could not update enrollment status.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div>
      <Link to="/instructor" className="back-link">
        <ArrowLeft size={15} />
        Back to My Courses
      </Link>

      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Enrolled Students</h1>
          <p className="page-subtitle">
            View student roster details and update enrollment statuses.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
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
          <div className="state-title">Loading student roster…</div>
        </div>
      )}

      {!loading && !error && course && (
        <>
          <section className="course-hero">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span className="code-chip">{course.code}</span>
                <EnrollmentWindowBadge
                  isOpen={course.is_enrollment_open}
                  isFull={
                    course.capacity !== null && course.enrolled_count >= course.capacity
                  }
                />
              </div>
              <h2 style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em" }}>
                {course.title}
              </h2>
              <div className="course-hero-meta">
                <span>
                  <CalendarClock size={14} />
                  Start date: <strong>{formatDate(course.start_date)}</strong>
                </span>
                <span>
                  <Users size={14} />
                  Active enrolled:{" "}
                  <strong>
                    {course.enrolled_count}
                    {course.capacity !== null ? ` / ${course.capacity}` : ""}
                  </strong>
                </span>
              </div>
            </div>
          </section>

          <div className="toolbar">
            <div className="toolbar-search input-with-icon">
              <Search size={16} className="input-icon" />
              <input
                type="search"
                className="input"
                placeholder="Search students by name or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search students"
              />
            </div>

            <div className="filter-pills" role="tablist" aria-label="Filter by status">
              {(["ALL", ...STATUS_OPTIONS] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === status}
                  className={`pill ${statusFilter === status ? "active" : ""}`}
                  onClick={() => setStatusFilter(status)}
                >
                  {status === "ALL" ? "All" : status[0] + status.slice(1).toLowerCase()} (
                  {counts[status]})
                </button>
              ))}
            </div>
          </div>

          {filteredRoster.length === 0 ? (
            <div className="state-box">
              <span className="state-icon">
                <Users size={22} />
              </span>
              <div className="state-title">
                {roster.length === 0
                  ? "No students enrolled yet"
                  : "No matching students found"}
              </div>
              <div className="state-desc">
                {roster.length === 0
                  ? "Students who enroll before the start date will appear here automatically."
                  : "Try adjusting your search or status filter."}
              </div>
            </div>
          ) : (
            <div className="panel">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Enrolled On</th>
                      <th>Last Updated</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Manage Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoster.map((student) => (
                      <tr key={student.enrollment_id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span className="avatar" aria-hidden="true">
                              {getInitials(student.student_name)}
                            </span>
                            <div>
                              <div className="table-primary-text">{student.student_name}</div>
                              <div className="table-sub-text">{student.student_email}</div>
                            </div>
                          </div>
                        </td>
                        <td>{formatDateTime(student.enrolled_at)}</td>
                        <td>{formatDateTime(student.updated_at)}</td>
                        <td>
                          <EnrollmentStatusBadge status={student.status} />
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            {updatingId === student.enrollment_id && (
                              <span className="spinner" />
                            )}
                            <select
                              className="status-select"
                              aria-label={`Change status for ${student.student_name}`}
                              value={student.status}
                              disabled={updatingId === student.enrollment_id}
                              onChange={(e) =>
                                void handleStatusChange(
                                  student,
                                  e.target.value as EnrollmentStatus,
                                )
                              }
                            >
                              {STATUS_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
