import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "../services/favoriteService.ts";
import type { Recipe } from "../types/recipe.ts";
import type { User } from "../types/user.ts";
import { useAuth } from "./AuthContext.tsx";

type FavoriteState = {
  owner: User | null;
  recipes: Recipe[];
  loading: boolean;
  error: string;
  mutationError: string;
  pending: number[];
};
type FavoriteValue = Omit<FavoriteState, "owner"> & {
  refresh: () => void;
  toggle: (recipe: Recipe) => Promise<void>;
};
const FavoritesContext = createContext<FavoriteValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const activeUser = useRef(user);
  activeUser.current = user;
  const [state, setState] = useState<FavoriteState>({
    owner: null,
    recipes: [],
    loading: false,
    error: "",
    mutationError: "",
    pending: [],
  });
  const readController = useRef<AbortController | null>(null);
  const writes = useRef(new Map<number, AbortController>());
  const refresh = useCallback(() => {
    if (writes.current.size > 0) return;
    readController.current?.abort();
    const current = new AbortController();
    readController.current = current;
    setState({
      owner: user,
      recipes: [],
      loading: !!user,
      error: "",
      mutationError: "",
      pending: [],
    });
    if (!user) return;
    getFavorites(current.signal)
      .then((recipes) => {
        if (!current.signal.aborted && activeUser.current === user) {
          setState((previous) => ({ ...previous, recipes, loading: false }));
        }
      })
      .catch((error: unknown) => {
        if (!current.signal.aborted && activeUser.current === user) {
          setState((previous) => ({
            ...previous,
            loading: false,
            error:
              error instanceof Error ? error.message : "조회에 실패했어요.",
          }));
        }
      });
  }, [user]);
  useEffect(() => {
    refresh();
    return () => {
      readController.current?.abort();
      for (const controller of writes.current.values()) controller.abort();
      writes.current.clear();
    };
  }, [refresh]);

  const toggle = async (recipe: Recipe) => {
    if (
      !user ||
      state.owner !== user ||
      state.loading ||
      state.error ||
      writes.current.has(recipe.id)
    )
      return;
    const current = new AbortController();
    writes.current.set(recipe.id, current);
    const wasFavorite = state.recipes.some((item) => item.id === recipe.id);
    setState((previous) => ({
      ...previous,
      recipes: wasFavorite
        ? previous.recipes.filter((item) => item.id !== recipe.id)
        : [...previous.recipes, recipe],
      mutationError: "",
      pending: [...previous.pending, recipe.id],
    }));
    try {
      if (wasFavorite) await removeFavorite(recipe.id, current.signal);
      else await addFavorite(recipe.id, current.signal);
    } catch (error) {
      if (!current.signal.aborted && activeUser.current === user) {
        // 실패한 항목만 되돌려 다른 항목의 동시 변경은 유지합니다.
        setState((previous) => ({
          ...previous,
          recipes: wasFavorite
            ? [...previous.recipes, recipe]
            : previous.recipes.filter((item) => item.id !== recipe.id),
          mutationError:
            error instanceof Error ? error.message : "변경에 실패했어요.",
        }));
      }
    } finally {
      if (writes.current.get(recipe.id) === current) {
        writes.current.delete(recipe.id);
      }
      if (!current.signal.aborted && activeUser.current === user) {
        setState((previous) => ({
          ...previous,
          pending: previous.pending.filter((id) => id !== recipe.id),
        }));
      }
    }
  };
  const visible = state.owner === user;
  return (
    <FavoritesContext.Provider
      value={{
        recipes: visible ? state.recipes : [],
        loading: !!user && (!visible || state.loading),
        error: visible ? state.error : "",
        mutationError: visible ? state.mutationError : "",
        pending: visible ? state.pending : [],
        refresh,
        toggle,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error("FavoritesProvider가 필요합니다.");
  return value;
}
