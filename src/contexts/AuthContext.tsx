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
  getCurrentUser,
  loginUser,
  logoutUser,
} from "../services/authService.ts";
import type { User } from "../types/user.ts";

type AuthState = {
  user: User | null;
  loading: boolean;
  error: string;
};
type AuthValue = AuthState & {
  busy: boolean;
  refresh: () => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    error: "",
  });
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const version = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    if (locked.current) return;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const requestId = ++version.current;
    setState({ user: null, loading: true, error: "" });
    getCurrentUser(current.signal)
      .then((user) => {
        if (!current.signal.aborted && requestId === version.current) {
          setState({ user, loading: false, error: "" });
        }
      })
      .catch(() => {
        if (!current.signal.aborted && requestId === version.current) {
          setState({
            user: null,
            loading: false,
            error: "로그인 상태를 확인하지 못했어요. 다시 시도해 주세요.",
          });
        }
      });
  }, []);

  useEffect(() => {
    refresh();
    const expire = () => {
      controller.current?.abort();
      version.current += 1;
      setState({ user: null, loading: false, error: "" });
    };
    window.addEventListener("recipe-session-expired", expire);
    return () => {
      controller.current?.abort();
      version.current += 1;
      window.removeEventListener("recipe-session-expired", expire);
    };
  }, [refresh]);

  const login = async (username: string, password: string) => {
    if (locked.current) throw new Error("이전 요청을 기다려 주세요.");
    locked.current = true;
    setBusy(true);
    controller.current?.abort();
    const requestId = ++version.current;
    try {
      const user = await loginUser(username, password);
      if (requestId === version.current) {
        setState({ user, loading: false, error: "" });
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const logout = async () => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await logoutUser();
      version.current += 1;
      controller.current?.abort();
      setState({ user: null, loading: false, error: "" });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <AuthContext.Provider value={{ ...state, busy, refresh, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider가 필요합니다.");
  return value;
}
