import type {
  AuthTokenResponse,
  Course,
  CourseCreatePayload,
  CourseUpdatePayload,
  EnrolledStudent,
  Enrollment,
  EnrollmentStatus,
  LoginPayload,
  RegisterPayload,
  User,
} from "../types/api";

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000").trim();
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "fsd23_access_token";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorizedCallback = handler;
}

function parseErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const entry = item as { loc?: unknown[]; msg?: string };
        const field = Array.isArray(entry.loc)
          ? entry.loc.filter((part) => part !== "body").join(".")
          : "";
        if (!entry.msg) return null;
        return field ? `${field}: ${entry.msg}` : entry.msg;
      })
      .filter((msg): msg is string => Boolean(msg));
    if (messages.length > 0) return messages.join(" · ");
  }
  return fallback;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  skipUnauthorizedRedirect?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, auth = true, skipUnauthorizedRedirect = false, headers, ...rest } = options;

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Unable to reach the backend API at ${API_BASE_URL}. Please ensure the server is running.`,
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsedBody: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth && !skipUnauthorizedRedirect) {
      setStoredToken(null);
      onUnauthorizedCallback?.();
    }
    const fallback = `Request failed (${response.status})`;
    throw new ApiError(parseErrorMessage(parsedBody, fallback), response.status);
  }

  return parsedBody as T;
}

export const api = {
  auth: {
    register(payload: RegisterPayload): Promise<AuthTokenResponse> {
      return request<AuthTokenResponse>("/api/auth/register", {
        method: "POST",
        body: payload,
        auth: false,
      });
    },
    login(payload: LoginPayload): Promise<AuthTokenResponse> {
      return request<AuthTokenResponse>("/api/auth/login", {
        method: "POST",
        body: payload,
        auth: false,
      });
    },
    me(): Promise<User> {
      return request<User>("/api/auth/me", {
        method: "GET",
        auth: true,
        skipUnauthorizedRedirect: true,
      });
    },
  },
  courses: {
    list(params?: { available_only?: boolean; search?: string }): Promise<Course[]> {
      const query = new URLSearchParams();
      if (params?.available_only) query.set("available_only", "true");
      if (params?.search?.trim()) query.set("search", params.search.trim());
      const suffix = query.toString() ? `?${query.toString()}` : "";
      return request<Course[]>(`/api/courses${suffix}`);
    },
    my(): Promise<Course[]> {
      return request<Course[]>("/api/courses/my");
    },
    get(courseId: number): Promise<Course> {
      return request<Course>(`/api/courses/${courseId}`);
    },
    create(payload: CourseCreatePayload): Promise<Course> {
      return request<Course>("/api/courses", {
        method: "POST",
        body: payload,
      });
    },
    update(courseId: number, payload: CourseUpdatePayload): Promise<Course> {
      return request<Course>(`/api/courses/${courseId}`, {
        method: "PATCH",
        body: payload,
      });
    },
    delete(courseId: number): Promise<void> {
      return request<void>(`/api/courses/${courseId}`, {
        method: "DELETE",
      });
    },
    enrollments(courseId: number): Promise<EnrolledStudent[]> {
      return request<EnrolledStudent[]>(`/api/courses/${courseId}/enrollments`);
    },
  },
  enrollments: {
    create(courseId: number): Promise<Enrollment> {
      return request<Enrollment>("/api/enrollments", {
        method: "POST",
        body: { course_id: courseId },
      });
    },
    my(): Promise<Enrollment[]> {
      return request<Enrollment[]>("/api/enrollments/my");
    },
    get(enrollmentId: number): Promise<Enrollment> {
      return request<Enrollment>(`/api/enrollments/${enrollmentId}`);
    },
    drop(enrollmentId: number): Promise<Enrollment> {
      return request<Enrollment>(`/api/enrollments/${enrollmentId}/drop`, {
        method: "PATCH",
      });
    },
    updateStatus(enrollmentId: number, status: EnrollmentStatus): Promise<Enrollment> {
      return request<Enrollment>(`/api/enrollments/${enrollmentId}/status`, {
        method: "PATCH",
        body: { status },
      });
    },
  },
};
