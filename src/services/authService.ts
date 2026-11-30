import type { User } from "../types/user.ts";
import { ApiError, request } from "./api.ts";

export async function getCurrentUser(
  signal?: AbortSignal,
): Promise<User | null> {
  try {
    return await request<User>("/auth/me", { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function loginUser(username: string, password: string): Promise<User> {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function logoutUser(): Promise<void> {
  try {
    await request<void>("/auth/logout", { method: "POST" });
  } catch (error) {
    // 이미 만료된 세션은 로그아웃 완료로 취급합니다.
    if (error instanceof ApiError && error.status === 401) return;
    throw error;
  }
}
