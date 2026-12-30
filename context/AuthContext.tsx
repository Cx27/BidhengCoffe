import { supabase } from "@/lib/supabase";
import { Session, User } from "@supabase/supabase-js";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type UserRole = "admin" | "customer" | "guest";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isGuest: boolean;
  role: UserRole;
  isAdmin: boolean;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function resolveUserRole(user: User | null, isGuest: boolean): UserRole {
  if (!user) return "guest";

  // Prioritaskan app_metadata (lebih aman, tidak bisa diubah client),
  // fallback ke user_metadata agar tetap kompatibel dengan metadata register saat ini.
  const rawRole = user.app_metadata?.role ?? user.user_metadata?.role;
  const normalizedRole =
    typeof rawRole === "string" ? rawRole.trim().toLowerCase() : "";

  if (normalizedRole === "admin") return "admin";
  if (isGuest) return "guest";
  return "customer";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGuest, setIsGuest] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      if (session) setIsGuest(false);
      setIsLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!isMounted) return;
        setSession(session);
        setUser(session?.user ?? null);
        if (session) setIsGuest(false);
        setIsLoading(false);
      },
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const continueAsGuest = useCallback(() => {
    setIsGuest(true);
  }, []);

  const signOut = useCallback(async () => {
    setIsGuest(false);
    await supabase.auth.signOut();
  }, []);

  const role = useMemo(() => resolveUserRole(user, isGuest), [user, isGuest]);

  const isAdmin = Boolean(user) && role === "admin";

  const value = useMemo(
    () => ({
      user,
      session,
      isLoading,
      isGuest,
      role,
      isAdmin,
      continueAsGuest,
      signOut,
    }),
    [
      user,
      session,
      isLoading,
      isGuest,
      role,
      isAdmin,
      continueAsGuest,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider!");
  }
  return context;
}
