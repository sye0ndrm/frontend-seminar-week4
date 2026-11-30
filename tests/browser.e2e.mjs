import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const recipes = Array.from({ length: 15 }, (_, index) => ({
  id: index + 1,
  name: ["김치밥", "김치찌개", "파스타"][index] || `레시피 ${index + 1}`,
  ingredients: ["밥", "채소"],
  instructions: ["재료를 준비합니다.", "맛있게 조리합니다."],
  prepTimeMinutes: 10,
  cookTimeMinutes: 15,
  servings: 2,
  difficulty: "Easy",
  cuisine: "Korean",
  caloriesPerServing: 300,
  tags: index % 2 === 0 ? ["집밥", "간편요리"] : ["집밥"],
  userId: 1,
  image: "/test-image.svg",
  rating: 4.5,
  reviewCount: 3,
  mealType: ["Dinner"],
}));
const user = { id: 1, username: "admin", displayName: "관리자" };
const requests = [];
const favorites = new Set();
let sessionValid = false;
let failWrite = false;
let failLogout = false;
let failList = false;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const path = decodeURIComponent(url.pathname.replace(/^\/api/, ""));
    const json = (body, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const body = async () => {
      let text = "";
      for await (const chunk of req) text += chunk;
      return text ? JSON.parse(text) : {};
    };
    if (url.pathname.startsWith("/api/")) {
      requests.push({ path, q: url.searchParams.get("q"), method: req.method });
      const authenticated =
        sessionValid && req.headers.cookie?.includes("recipe_session=test");
      if (path === "/auth/login") {
        const input = await body();
        if (input.username !== "admin" || input.password !== "admin1234") {
          return json(
            { message: "아이디 또는 비밀번호를 확인해 주세요." },
            401,
          );
        }
        sessionValid = true;
        res.setHeader(
          "Set-Cookie",
          "recipe_session=test; HttpOnly; Path=/; SameSite=Lax",
        );
        return json(user);
      }
      if (path === "/auth/me") {
        return authenticated ? json(user) : json({ message: "인증 필요" }, 401);
      }
      if (path === "/auth/logout") {
        if (failLogout) {
          failLogout = false;
          return json({ message: "로그아웃 실패" }, 500);
        }
        sessionValid = false;
        res.setHeader("Set-Cookie", "recipe_session=; Max-Age=0; Path=/");
        res.writeHead(204);
        return res.end();
      }
      if (path.startsWith("/favorites") && !authenticated) {
        return json({ message: "세션이 만료됐습니다." }, 401);
      }
      if (path.startsWith("/favorites") && req.method !== "GET") {
        const id =
          req.method === "POST"
            ? (await body()).recipeId
            : Number(path.split("/").pop());
        await delay(700);
        if (failWrite) {
          failWrite = false;
          return json({ message: "즐겨찾기 저장에 실패했어요." }, 500);
        }
        if (req.method === "POST") {
          favorites.add(id);
          return json({ recipeId: id }, 201);
        }
        favorites.delete(id);
        res.writeHead(204);
        return res.end();
      }
      if (path === "/recipes/tags") return json(["집밥", "간편요리"]);
      if (/^\/recipes\/\d+$/.test(path)) {
        const recipe = recipes.find(
          (item) => item.id === Number(path.split("/").pop()),
        );
        return recipe ? json(recipe) : json({ message: "레시피 없음" }, 404);
      }
      if (failList && path === "/recipes") {
        failList = false;
        return json({ message: "목록 요청 실패" }, 500);
      }
      let selected =
        path === "/favorites"
          ? recipes.filter((item) => favorites.has(item.id))
          : recipes;
      if (path === "/recipes/search") {
        const q = url.searchParams.get("q") || "";
        await delay(q === "김" ? 650 : 20);
        selected = selected.filter((item) => item.name.includes(q));
      }
      if (path.startsWith("/recipes/tag/")) {
        const tag = path.slice("/recipes/tag/".length);
        selected = selected.filter((item) => item.tags.includes(tag));
      }
      const skip = Number(url.searchParams.get("skip") || 0);
      const limit = Number(url.searchParams.get("limit") || 30);
      return json({
        recipes: selected.slice(skip, skip + limit),
        total: selected.length,
        skip,
        limit,
      });
    }
    if (url.pathname === "/test-image.svg") {
      res.writeHead(200, { "Content-Type": "image/svg+xml" });
      return res.end(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#e7eddf"/></svg>',
      );
    }
    const file = resolve(
      "dist",
      url.pathname === "/" ? "index.html" : `.${url.pathname}`,
    );
    if (!file.startsWith(`${resolve("dist")}/`)) {
      res.writeHead(403);
      return res.end();
    }
    const types = {
      ".js": "text/javascript",
      ".css": "text/css",
      ".html": "text/html",
      ".png": "image/png",
    };
    const contents = await readFile(file);
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
    });
    res.end(contents);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const goto = async (hash) => {
  await page.goto(`${base}/${hash}`);
};
const waitEnabled = async () => {
  await page
    .getByRole("button", { name: /즐겨찾기 (추가|해제)/ })
    .first()
    .waitFor();
  await page.waitForFunction(() => {
    const button = document.querySelector(".favorite-button");
    return button && !button.disabled;
  });
};
try {
  await goto("#/");
  await page.waitForSelector(".recipe-grid .recipe-card");
  assert.equal(await page.locator(".recipe-grid .recipe-card").count(), 6);
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByRole("link", { name: "레시피 7 자세히 보기" }).waitFor();
  await page.getByRole("button", { name: "간편요리", exact: true }).click();
  await page.getByRole("link", { name: "김치밥 자세히 보기" }).waitFor();
  assert.ok(page.url().includes("tag="));
  assert.ok(!page.url().includes("page="));
  await page.getByRole("button", { name: "전체", exact: true }).click();
  const search = page.getByLabel("레시피 이름 검색");
  const beforeSearch = requests.filter(
    (item) => item.path === "/recipes/search",
  ).length;
  await search.fill("김");
  await delay(60);
  await search.fill("김치");
  await delay(60);
  await search.fill("김치밥");
  await page.getByRole("link", { name: "김치밥 자세히 보기" }).waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll(".recipe-grid .recipe-card").length === 1,
  );
  const afterSearch = requests.filter(
    (item) => item.path === "/recipes/search",
  ).length;
  assert.equal(afterSearch - beforeSearch, 1);
  await search.fill("김");
  await delay(360);
  await search.fill("김치밥");
  await delay(1000);
  assert.equal(await page.locator(".recipe-grid .recipe-card").count(), 1);
  assert.equal(await search.inputValue(), "김치밥");
  console.log("PASS: 서버 페이지네이션, 태그, 자동 검색·디바운스·응답 순서");

  await goto("#/me");
  await page
    .getByRole("heading", { name: "로그인이 필요해요" })
    .waitFor();
  await page.getByRole("link", { name: "로그인하기", exact: true }).click();
  await page.getByLabel("아이디", { exact: true }).fill("admin");
  await page.getByLabel("비밀번호", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "비밀번호" }).waitFor();
  await page.getByLabel("비밀번호", { exact: true }).fill("admin1234");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page
    .getByRole("heading", { name: "마이페이지", exact: true })
    .waitFor();
  assert.ok(page.url().endsWith("#/me"));
  await page.getByText("아직 즐겨찾기한 레시피가 없어요.").waitFor();
  await page.reload();
  await page
    .getByRole("heading", { name: "마이페이지", exact: true })
    .waitFor();
  console.log("PASS: 보호 페이지, 로그인 실패·성공, 원래 화면 복귀, 세션 복원");

  await goto("#/recipes/1");
  await waitEnabled();
  const favorite = page.getByRole("button", { name: "♡ 즐겨찾기 추가" });
  await favorite.click();
  assert.equal(
    await page.locator(".favorite-button").getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(await page.locator(".favorite-button").isDisabled(), true);
  await waitEnabled();
  await page.getByRole("link", { name: /마이페이지/ }).click();
  await page.getByRole("link", { name: "김치밥 자세히 보기" }).waitFor();
  assert.equal(await page.locator(".favorite-card").count(), 1);
  failWrite = true;
  await page.getByRole("button", { name: "♥ 즐겨찾기 해제" }).click();
  await page.getByText("아직 즐겨찾기한 레시피가 없어요.").waitFor();
  await page.getByRole("link", { name: "김치밥 자세히 보기" }).waitFor();
  assert.equal(await page.locator(".favorite-card").count(), 1);
  await page.getByRole("button", { name: "♥ 즐겨찾기 해제" }).click();
  await delay(800);
  await page.reload();
  await page.getByText("아직 즐겨찾기한 레시피가 없어요.").waitFor();
  await goto("#/recipes/2");
  await waitEnabled();
  failWrite = true;
  await page.getByRole("button", { name: "♡ 즐겨찾기 추가" }).click();
  await page.getByRole("alert").filter({ hasText: "저장에 실패" }).waitFor();
  assert.equal(
    await page.locator(".favorite-button").getAttribute("aria-pressed"),
    "false",
  );
  console.log(
    "PASS: 즐겨찾기 즉시 반영, 저장·해제, 마이페이지 동기화, 실패 복구",
  );

  failLogout = true;
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "로그아웃하지" }).waitFor();
  await page.getByRole("link", { name: /마이페이지/ }).waitFor();
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await page.getByRole("link", { name: "로그인하고 즐겨찾기" }).waitFor();
  await goto("#/me");
  await page
    .getByRole("heading", { name: "로그인이 필요해요" })
    .waitFor();
  failList = true;
  await goto("#/");
  await page.getByRole("alert").filter({ hasText: "목록 요청 실패" }).waitFor();
  await page.getByRole("button", { name: "다시 불러오기" }).click();
  await page.waitForSelector(".recipe-grid .recipe-card");
  console.log("PASS: 로그아웃 실패·성공, 보호 정보 제거, 목록 오류·재시도");

  await page.setViewportSize({ width: 375, height: 812 });
  await goto("#/login");
  await page.getByRole("heading", { name: "로그인", exact: true }).waitFor();
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  await mkdir("test-results", { recursive: true });
  await page.screenshot({
    path: "test-results/login-mobile.png",
    fullPage: true,
  });
  console.log("PASS: 모바일 레이아웃 및 브라우저 런타임 오류 없음");
} catch (error) {
  await mkdir("test-results", { recursive: true });
  await page.screenshot({ path: "test-results/failure.png", fullPage: true });
  console.error("Browser errors:", errors);
  throw error;
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
