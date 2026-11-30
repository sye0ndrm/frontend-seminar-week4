import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { listHref, loginHref, readRoute } from "../src/lib/routes.ts";
import { ApiError } from "../src/services/api.ts";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
} from "../src/services/authService.ts";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "../src/services/favoriteService.ts";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("로그인은 JSON과 세션 쿠키를 사용하고 사용자 정보를 반환한다", async () => {
  const user = { id: 1, username: "admin", displayName: "관리자" };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/auth/login");
    assert.equal(options.credentials, "include");
    assert.equal(options.method, "POST");
    assert.equal(options.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(options.body), {
      username: "admin",
      password: "admin1234",
    });
    return Response.json(user);
  };
  assert.deepEqual(await loginUser("admin", "admin1234"), user);
});

test("로그인 상태 복원에서 401은 비로그인, 서버 오류는 실패로 구분한다", async () => {
  globalThis.fetch = async () =>
    Response.json({ message: "인증 필요" }, { status: 401 });
  assert.equal(await getCurrentUser(), null);
  globalThis.fetch = async () =>
    Response.json({ message: "서버 오류" }, { status: 500 });
  await assert.rejects(
    getCurrentUser(),
    (error) => error instanceof ApiError && error.status === 500,
  );
});

test("잘못된 비밀번호는 로그인 실패로 전달한다", async () => {
  globalThis.fetch = async () =>
    Response.json({ message: "인증 실패" }, { status: 401 });
  await assert.rejects(loginUser("admin", "wrong"), /인증 실패/);
});

test("로그아웃은 POST를 보내며 204 및 만료된 세션을 처리한다", async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/auth/logout");
    assert.equal(options.method, "POST");
    assert.equal(options.credentials, "include");
    return new Response(null, { status: 204 });
  };
  await logoutUser();
  globalThis.fetch = async () => new Response(null, { status: 401 });
  await logoutUser();
});

test("즐겨찾기 목록은 100개 제한 이후 페이지도 조회한다", async () => {
  const calls = [];
  globalThis.fetch = async (input, options) => {
    const url = new URL(input, "https://recipes.local");
    const skip = Number(url.searchParams.get("skip"));
    calls.push(skip);
    assert.equal(options.credentials, "include");
    return Response.json({
      recipes: Array.from({ length: skip === 0 ? 100 : 5 }, (_, index) => ({
        id: skip + index + 1,
      })),
      total: 105,
      skip,
      limit: 100,
    });
  };
  assert.equal((await getFavorites()).length, 105);
  assert.deepEqual(calls, [0, 100]);
});

test("즐겨찾기 등록과 해제는 명세의 POST와 DELETE를 사용한다", async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, method: options.method, body: options.body });
    return options.method === "POST"
      ? Response.json({ recipeId: 7 }, { status: 201 })
      : new Response(null, { status: 204 });
  };
  await addFavorite(7);
  await removeFavorite(7);
  assert.deepEqual(calls, [
    { url: "/api/favorites", method: "POST", body: '{"recipeId":7}' },
    { url: "/api/favorites/7", method: "DELETE", body: undefined },
  ]);
});

test("주소에 검색어·태그·페이지를 보존한다", () => {
  assert.deepEqual(readRoute(listHref(["집밥"], 2, "김치 & 밥")), {
    kind: "list",
    tags: ["집밥"],
    page: 2,
    query: "김치 & 밥",
  });
  assert.deepEqual(readRoute(loginHref("#/recipes/7")), {
    kind: "login",
    next: "#/recipes/7",
  });
  assert.deepEqual(readRoute("#/login?next=https://example.com"), {
    kind: "login",
    next: "#/",
  });
});
