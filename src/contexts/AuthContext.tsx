import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { get, post } from '../lib/api';

export type Me = {
  user: { id: string; email: string } | null;
  profile: { id: string; full_name: string; email: string; role: string; avatar_url?: string | null; is_active?: boolean } | null;
  roles: string[];
  permissions: string[];
  isStaff: boolean;
  active: boolean;
  unread: number;
} | null;

type AuthValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  me: Me;
  meLoading: boolean;
  refreshMe: () => Promise<void>;
  can: (perm: string | string[]) => boolean;
  hasRole: (role: string) => boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue>({
  user: null,
  session: null,
  loading: true,
  me: null,
  meLoading: false,
  refreshMe: async () => {},
  can: () => false,
  hasRole: () => false,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Me>(null);
  const [meLoading, setMeLoading] = useState(false);

  const refreshMe = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const s = data.session;
    if (!s) {
      setMe(null);
      return;
    }
    setMeLoading(true);
    try {
      const m = await get<Me>('/api/me');
      setMe(m && m.user ? m : null);
    } catch {
      setMe(null);
    } finally {
      setMeLoading(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        // "Jangan ingat saya": sesi hanya berlaku untuk tab ini.
        const noPersist = typeof localStorage !== 'undefined' && localStorage.getItem('smpn1_no_persist') === '1';
        const alive = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('smpn1_session_alive') === '1';
        if (data.session && noPersist && !alive) {
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }
        setSession(data.session);
        setUser(data.session?.user ?? null);
        setLoading(false);
        if (data.session) void refreshMe();
      })
      .catch(() => setLoading(false));

    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      setLoading(false);
      if (s) {
        void refreshMe();
      } else {
        setMe(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [refreshMe]);

  const can = useCallback(
    (perm: string | string[]) => {
      if (!me || !me.active) return false;
      if (me.permissions.includes('*')) return true;
      const list = Array.isArray(perm) ? perm : [perm];
      return list.some((p) => me.permissions.includes(p));
    },
    [me]
  );

  const hasRole = useCallback(
    (role: string) => {
      if (!me || !me.active) return false;
      return me.roles.includes(role);
    },
    [me]
  );

  const signOut = useCallback(async () => {
    try {
      await post('/api/me', { action: 'logout' });
    } catch {
      /* ignore audit failure */
    }
    await supabase.auth.signOut();
    setMe(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ user, session, loading, me, meLoading, refreshMe, can, hasRole, signOut }),
    [user, session, loading, me, meLoading, refreshMe, can, hasRole, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
