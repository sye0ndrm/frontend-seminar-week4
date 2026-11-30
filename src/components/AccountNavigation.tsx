import { useState } from "react";
import { useAuth } from "../contexts/AuthContext.tsx";
import { loginHref, profileHref } from "../lib/routes.ts";

export function AccountNavigation() {
  const { user, loading, error, busy, refresh, logout } = useAuth();
  const [logoutError, setLogoutError] = useState("");
  return (
    <nav className="account-nav" aria-label="회원 메뉴">
      {loading ? (
        <span role="status">로그인 확인 중…</span>
      ) : user ? (
        <>
          <a href={profileHref()}>
            {user.displayName || user.username}님의 마이페이지
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setLogoutError("");
              try {
                await logout();
              } catch {
                setLogoutError("로그아웃하지 못했어요. 다시 시도해 주세요.");
              }
            }}
          >
            {busy ? "처리 중…" : "로그아웃"}
          </button>
        </>
      ) : (
        <>
          <a href={loginHref(window.location.hash || "#/")}>로그인</a>
          {error && (
            <button type="button" onClick={refresh}>
              로그인 상태 다시 확인
            </button>
          )}
        </>
      )}
      {logoutError && <span role="alert">{logoutError}</span>}
    </nav>
  );
}
