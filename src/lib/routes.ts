type Route =
  | { kind: "list"; tags: string[]; page: number; query: string }
  | { kind: "detail"; id: number }
  | { kind: "login"; next: string }
  | { kind: "profile"; page: number }
  | { kind: "not-found" };

export function readRoute(hash: string): Route {
  try {
    const url = new URL(hash.replace(/^#/, "") || "/", "https://recipes.local");
    const rawPage = Number(url.searchParams.get("page") || "1");
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    if (url.pathname === "/") {
      return {
        kind: "list",
        tags: [...new Set(url.searchParams.getAll("tag"))],
        page,
        query: (url.searchParams.get("q") || "").trim(),
      };
    }
    if (url.pathname === "/me") return { kind: "profile", page };
    if (url.pathname === "/login") {
      const next = url.searchParams.get("next") || "#/";
      return {
        kind: "login",
        next:
          next.startsWith("#/") && !next.startsWith("#/login") ? next : "#/",
      };
    }
    const match = url.pathname.match(/^\/recipes\/(\d+)\/?$/);
    if (match) {
      const id = Number(match[1]);
      if (Number.isSafeInteger(id) && id > 0) return { kind: "detail", id };
    }
  } catch {
    // 잘못된 주소는 안내 화면으로 보냅니다.
  }
  return { kind: "not-found" };
}

export function listHref(tags: string[] = [], page = 1, query = ""): string {
  const params = new URLSearchParams();
  for (const tag of tags) params.append("tag", tag);
  if (page > 1) params.set("page", String(page));
  if (query.trim()) params.set("q", query.trim());
  const search = params.toString();
  return search ? `#/?${search}` : "#/";
}

export function detailHref(id: number): string {
  return `#/recipes/${id}`;
}

export function loginHref(next = "#/"): string {
  return `#/login?${new URLSearchParams({ next })}`;
}

export function profileHref(page = 1): string {
  return page > 1 ? `#/me?page=${page}` : "#/me";
}
