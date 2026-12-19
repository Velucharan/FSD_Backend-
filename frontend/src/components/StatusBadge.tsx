import type { EnrollmentStatus, UserRole } from "../types/api";

export function EnrollmentStatusBadge({ status }: { status: EnrollmentStatus }) {
  const config: Record<EnrollmentStatus, { label: string; className: string }> = {
    ENROLLED: { label: "Enrolled", className: "badge-success" },
    COMPLETED: { label: "Completed", className: "badge-info" },
    DROPPED: { label: "Dropped", className: "badge-warning" },
    REJECTED: { label: "Rejected", className: "badge-danger" },
  };
  const { label, className } = config[status];
  return (
    <span className={`badge ${className}`}>
      <span className="badge-dot" />
      {label}
    </span>
  );
}

export function EnrollmentWindowBadge({
  isOpen,
  isFull = false,
}: {
  isOpen: boolean;
  isFull?: boolean;
}) {
  if (!isOpen) {
    return (
      <span className="badge badge-danger">
        <span className="badge-dot" />
        Closed · Past Start Date
      </span>
    );
  }
  if (isFull) {
    return (
      <span className="badge badge-warning">
        <span className="badge-dot" />
        Full Capacity
      </span>
    );
  }
  return (
    <span className="badge badge-success">
      <span className="badge-dot" />
      Open
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span className={`badge ${role === "INSTRUCTOR" ? "badge-primary" : "badge-neutral"}`}>
      {role}
    </span>
  );
}
