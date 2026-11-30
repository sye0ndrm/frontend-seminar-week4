import { useCallback, useEffect, useState } from "react";
import { RecipeCard } from "../components/RecipeCard.tsx";
import { ErrorState, LoadingState } from "../components/RequestState.tsx";
import { useRecipeRequest } from "../hooks/useRecipeRequest.ts";
import { listHref } from "../lib/routes.ts";
import {
  getRecipes,
  getRecipeTags,
  PAGE_SIZE,
  searchRecipes,
} from "../services/recipeService.ts";
export function RecipeListPage({
  tags,
  page,
  query,
}: {
  tags: string[];
  page: number;
  query: string;
}) {
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  useEffect(() => {
    if (input.trim() === query) return;
    const timer = setTimeout(() => {
      window.location.hash = listHref(tags, 1, input.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [input, query, tags]);
  const searchWaiting = input.trim() !== query;
  const load = useCallback(
    (signal: AbortSignal) =>
      query
        ? searchRecipes(query, tags, page, signal)
        : getRecipes(tags, page, signal),
    [tags, page, query],
  );
  const { data, loading, error, retry } = useRecipeRequest(load);
  const tagRequest = useRecipeRequest(getRecipeTags);
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const currentPage = data ? Math.floor(data.skip / PAGE_SIZE) + 1 : page;
  const visible = data?.recipes ?? [];
  const firstPage = Math.max(1, Math.min(currentPage - 2, pageCount - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => firstPage + index,
  );
  const toggleTag = (tag: string) => {
    const next = tags.includes(tag)
      ? tags.filter((value) => value !== tag)
      : [...tags, tag];
    window.location.hash = listHref(next, 1, input.trim());
  };
  const goToPage = (number: number) => {
    window.location.hash = listHref(tags, number, query);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <section className="list-intro" aria-labelledby="list-heading">
        <h1 id="list-heading">레시피</h1>
        <p>태그를 선택해 원하는 요리를 찾아보세요.</p>
      </section>
      <search>
        <form
          className="search-form"
          onSubmit={(event) => {
            event.preventDefault();
            window.location.hash = listHref(tags, 1, input.trim());
          }}
        >
          <label htmlFor="recipe-search">레시피 이름 검색</label>
          <div className="search-field">
            <input
              id="recipe-search"
              type="search"
              placeholder="어떤 요리를 찾고 있나요?"
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
            {input && (
              <button type="button" onClick={() => setInput("")}>
                검색어 지우기
              </button>
            )}
          </div>
          <span className="muted" aria-live="polite">
            {searchWaiting ? "입력을 마치면 자동으로 검색해요." : ""}
          </span>
        </form>
      </search>
      {loading && <LoadingState message="레시피를 불러오는 중입니다." />}
      {error && <ErrorState message={error} onRetry={retry} />}
      <section className="filter-section" aria-label="요리 태그 필터">
        <div className="filter-heading">
          <h2>태그</h2>
          <span>여러 개 선택할 수 있어요</span>
        </div>
        <div className="tag-filters">
          <button
            type="button"
            className={`filter-button ${tags.length === 0 ? "selected" : ""}`}
            aria-pressed={tags.length === 0}
            onClick={() => {
              window.location.hash = listHref([], 1, input.trim());
            }}
          >
            전체
          </button>
          {tagRequest.data?.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`filter-button ${tags.includes(tag) ? "selected" : ""}`}
              aria-pressed={tags.includes(tag)}
              onClick={() => toggleTag(tag)}
            >
              {tags.includes(tag) && <span aria-hidden="true">✓ </span>}
              {tag}
            </button>
          ))}
        </div>
        {tagRequest.loading && (
          <LoadingState message="태그를 불러오는 중입니다." />
        )}
        {tagRequest.error && (
          <ErrorState message={tagRequest.error} onRetry={tagRequest.retry} />
        )}
      </section>
      {data && !searchWaiting && (
        <>
          <div className="results-heading" aria-live="polite">
            <p>
              총 <strong>{data.total}</strong>개의 레시피
            </p>
            {tags.length > 0 && (
              <p className="filter-summary">
                선택한 태그 중 하나라도 포함한 요리
              </p>
            )}
          </div>
          {visible.length === 0 ? (
            <div className="request-state">
              <h2>조건에 맞는 요리가 없어요.</h2>
              <p>다른 태그를 선택하거나 전체 목록을 확인해 주세요.</p>
              <a className="button button-primary" href={listHref()}>
                전체 레시피 보기
              </a>
            </div>
          ) : (
            <section className="recipe-grid" aria-label="레시피 목록">
              {visible.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </section>
          )}
          {data.total > 0 && (
            <nav className="pagination" aria-label="레시피 페이지 선택">
              <button
                className="page-button page-direction"
                type="button"
                disabled={currentPage === 1}
                onClick={() => {
                  goToPage(currentPage - 1);
                }}
              >
                이전
              </button>
              {pageNumbers.map((number) => (
                <button
                  key={number}
                  type="button"
                  className={`page-button ${number === currentPage ? "current" : ""}`}
                  aria-label={`${number}페이지`}
                  aria-current={number === currentPage ? "page" : undefined}
                  onClick={() => {
                    goToPage(number);
                  }}
                >
                  {number}
                </button>
              ))}
              <button
                className="page-button page-direction"
                type="button"
                disabled={currentPage === pageCount}
                onClick={() => {
                  goToPage(currentPage + 1);
                }}
              >
                다음
              </button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
