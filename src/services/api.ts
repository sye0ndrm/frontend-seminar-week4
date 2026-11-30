const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    let message = `요청에 실패했습니다. (${response.status})`;
    try {
      const body: { message?: string } = await response.json();
      if (typeof body.message === "string") message = body.message;
    } catch {
      // 프록시가 반환하는 HTML 오류도 공통 메시지로 처리합니다.
    }
    if (
      response.status === 401 &&
      !options.signal?.aborted &&
      path.startsWith("/favorites") &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new Event("recipe-session-expired"));
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
