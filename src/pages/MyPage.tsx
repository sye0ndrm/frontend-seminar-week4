import { FavoriteButton } from "../components/FavoriteButton.tsx";
import { RecipeCard } from "../components/RecipeCard.tsx";
import { ErrorState, LoadingState } from "../components/RequestState.tsx";
import { useAuth } from "../contexts/AuthContext.tsx";
import { useFavorites } from "../contexts/FavoritesContext.tsx";
import { loginHref, profileHref } from "../lib/routes.ts";
import { PAGE_SIZE } from "../services/recipeService.ts";

export function MyPage({ page }: { page: number }) {
  const auth = useAuth();
  const favorites = useFavorites();
  if (auth.loading)
    return <LoadingState message="로그인 상태를 확인하고 있어요." />;
  if (auth.error)
    return <ErrorState message={auth.error} onRetry={auth.refresh} />;
  if (!auth.user) {
    return (
      <section className="account-panel">
        <h1>로그인이 필요해요</h1>
        <p>내 정보와 즐겨찾기한 레시피를 확인하려면 로그인해 주세요.</p>
        <a
          className="button button-primary"
          href={loginHref(profileHref(page))}
        >
          로그인하기
        </a>
      </section>
    );
  }
  const recipes = [...favorites.recipes].sort((a, b) => a.id - b.id);
  const pageCount = Math.max(1, Math.ceil(recipes.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = recipes.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  return (
    <>
      <section className="list-intro" aria-labelledby="profile-heading">
        <p className="eyebrow">나의 레시피 노트</p>
        <h1 id="profile-heading">마이페이지</h1>
        <dl className="profile-info">
          <div>
            <dt>이름</dt>
            <dd>{auth.user.displayName || auth.user.username}</dd>
          </div>
          <div>
            <dt>아이디</dt>
            <dd>{auth.user.username}</dd>
          </div>
        </dl>
      </section>
      <div className="section-heading">
        <h2>즐겨찾기한 레시피</h2>
        <span aria-live="polite">{recipes.length}개</span>
      </div>
      {favorites.loading && (
        <LoadingState message="즐겨찾기를 불러오는 중입니다." />
      )}
      {favorites.error && (
        <ErrorState message={favorites.error} onRetry={favorites.refresh} />
      )}
      {!favorites.loading && !favorites.error && (
        <>
          {recipes.length === 0 ? (
            <div className="request-state">
              <h2>아직 즐겨찾기한 레시피가 없어요.</h2>
              <a className="button button-primary" href="#/">
                레시피 둘러보기
              </a>
            </div>
          ) : (
            <section className="recipe-grid" aria-label="즐겨찾기 목록">
              {visible.map((recipe) => (
                <div key={recipe.id} className="favorite-card">
                  <RecipeCard recipe={recipe} />
                  <FavoriteButton recipe={recipe} />
                </div>
              ))}
            </section>
          )}
          {pageCount > 1 && (
            <nav className="pagination" aria-label="즐겨찾기 페이지 선택">
              <button
                className="page-button"
                type="button"
                disabled={currentPage === 1}
                onClick={() => {
                  window.location.hash = profileHref(currentPage - 1);
                }}
              >
                이전
              </button>
              <span>
                {currentPage} / {pageCount}
              </span>
              <button
                className="page-button"
                type="button"
                disabled={currentPage === pageCount}
                onClick={() => {
                  window.location.hash = profileHref(currentPage + 1);
                }}
              >
                다음
              </button>
            </nav>
          )}
          {favorites.mutationError && (
            <p role="alert">{favorites.mutationError}</p>
          )}
        </>
      )}
    </>
  );
}
