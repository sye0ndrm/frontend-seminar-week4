import type { Recipe, RecipeListResponse } from "../types/recipe.ts";
import { request } from "./api.ts";

export async function getFavorites(signal?: AbortSignal): Promise<Recipe[]> {
  const recipes: Recipe[] = [];
  let skip = 0;
  while (true) {
    const params = new URLSearchParams({
      limit: "100",
      skip: String(skip),
      sortBy: "id",
      order: "asc",
    });
    const result = await request<RecipeListResponse>(`/favorites?${params}`, {
      signal,
    });
    recipes.push(...result.recipes);
    skip += result.recipes.length;
    if (skip >= result.total) {
      return [
        ...new Map(recipes.map((recipe) => [recipe.id, recipe])).values(),
      ];
    }
    if (result.recipes.length === 0) {
      throw new Error("즐겨찾기를 모두 불러오지 못했습니다.");
    }
  }
}

export async function addFavorite(
  recipeId: number,
  signal?: AbortSignal,
): Promise<void> {
  await request("/favorites", {
    method: "POST",
    body: JSON.stringify({ recipeId }),
    signal,
  });
}

export function removeFavorite(
  recipeId: number,
  signal?: AbortSignal,
): Promise<void> {
  return request(`/favorites/${recipeId}`, { method: "DELETE", signal });
}
