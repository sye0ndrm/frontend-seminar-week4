import { useEffect, useState } from "react";
import { LoadingState } from "../components/RequestState.tsx";
import { useAuth } from "../contexts/AuthContext.tsx";

export function LoginPage({ next }: { next: string }) {
  const { user, loading, busy, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) window.location.replace(next);
  }, [user, next]);
  if (loading) return <LoadingState message="로그인 상태를 확인하고 있어요." />;
  if (user) return <LoadingState message="이전 화면으로 이동하고 있어요." />;
  return (
    <section className="account-panel" aria-labelledby="login-heading">
      <p className="eyebrow">다시 만나 반가워요</p>
      <h1 id="login-heading">로그인</h1>
      <p className="muted">좋아하는 레시피를 모아보세요.</p>
      <form
        className="login-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setError("");
          try {
            await login(username.trim(), password);
            setPassword("");
          } catch (error) {
            setError(
              error instanceof Error ? error.message : "로그인에 실패했어요.",
            );
          }
        }}
      >
        <label htmlFor="username">아이디</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          disabled={busy}
        />
        <label htmlFor="password">비밀번호</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button button-primary"
          type="submit"
          disabled={busy || !username.trim() || !password}
        >
          {busy ? "로그인 중…" : "로그인"}
        </button>
      </form>
    </section>
  );
}
