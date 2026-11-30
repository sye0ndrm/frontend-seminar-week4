import { useAuth } from "../contexts/AuthContext.tsx";
import { useFavorites } from "../contexts/FavoritesContext.tsx";
import { detailHref, loginHref } from "../lib/routes.ts";
import type { Recipe } from "../types/recipe.ts";

export function FavoriteButton({ recipe }: { recipe: Recipe }) {
  const auth = useAuth();
  const favorites = useFavorites();
  if (auth.loading) return <p role="status">로그인 확인 중…</p>;
  if (auth.error) {
    return (
      <div className="favorite-action">
        <p role="alert">{auth.error}</p>
        <button type="button" onClick={auth.refresh}>
          다시 확인
        </button>
      </div>
    );
  }
  if (!auth.user) {
    return (
      <a className="button" href={loginHref(detailHref(recipe.id))}>
        로그인하고 즐겨찾기
      </a>
    );
  }
  if (favorites.error) {
    return (
      <div className="favorite-action">
        <p role="alert">{favorites.error}</p>
        <button type="button" onClick={favorites.refresh}>
          즐겨찾기 다시 불러오기
        </button>
      </div>
    );
  }
  const selected = favorites.recipes.some((item) => item.id === recipe.id);
  const pending = favorites.pending.includes(recipe.id);
  return (
    <div className="favorite-action">
      <button
        type="button"
        className={`button favorite-button ${selected ? "selected" : ""}`}
        aria-pressed={selected}
        disabled={favorites.loading || pending}
        onClick={() => favorites.toggle(recipe)}
      >
        {selected ? "♥ 즐겨찾기 해제" : "♡ 즐겨찾기 추가"}
      </button>
      <span className="muted" role="status">
        {favorites.loading ? "즐겨찾기 확인 중…" : pending ? "저장 중…" : ""}
      </span>
      {favorites.mutationError && <p role="alert">{favorites.mutationError}</p>}
    </div>
  );
}
