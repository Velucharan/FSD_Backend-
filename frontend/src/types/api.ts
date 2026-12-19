export type UserRole = "STUDENT" | "INSTRUCTOR";

export type EnrollmentStatus = "ENROLLED" | "DROPPED" | "COMPLETED" | "REJECTED";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface Course {
  id: number;
  title: string;
  code: string;
  description: string | null;
  start_date: string;
  capacity: number | null;
  instructor_id: number;
  instructor_name: string;
  enrolled_count: number;
  is_enrollment_open: boolean;
  created_at: string;
  updated_at: string;
}

export interface CourseCreatePayload {
  title: string;
  code: string;
  description?: string | null;
  start_date: string;
  capacity?: number | null;
}

export interface CourseUpdatePayload {
  title?: string;
  code?: string;
  description?: string | null;
  start_date?: string;
  capacity?: number | null;
}

export interface EnrollmentCourseSummary {
  id: number;
  title: string;
  code: string;
  start_date: string;
  instructor_name: string;
}

export interface Enrollment {
  id: number;
  student_id: number;
  course_id: number;
  status: EnrollmentStatus;
  enrolled_at: string;
  updated_at: string;
  course: EnrollmentCourseSummary;
}

export interface EnrolledStudent {
  enrollment_id: number;
  student_id: number;
  student_name: string;
  student_email: string;
  status: EnrollmentStatus;
  enrolled_at: string;
  updated_at: string;
}
