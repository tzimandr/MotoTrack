/**
 * Who is signed in. Wraps Supabase Auth so screens only see
 * `session`, `user`, `profile` and a few actions.
 */
import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  username: string | null;
  display_name: string;
  city: string | null;
};

type SignUpResult = { needsConfirmation: boolean };

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  /** Row from public.profiles — null until loaded (or when offline on first launch) */
  profile: Profile | null;
  /** False until the saved session has been read, so the app never flashes the sign-in screen */
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, 'display_name' | 'city' | 'username'>>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => {})
      .finally(() => setReady(true));

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  // Load the profile row whenever the signed-in user changes.
  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    let alive = true;
    supabase
      .from('profiles')
      .select('id, username, display_name, city')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data) setProfile(data as Profile);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(friendlyError(error.message));
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: displayName.trim() } },
    });
    if (error) throw new Error(friendlyError(error.message));
    // With "Confirm email" on, Supabase returns no session until the link is clicked.
    return { needsConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    // Local sign-out works offline too.
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) throw new Error(friendlyError(error.message));
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Pick<Profile, 'display_name' | 'city' | 'username'>>) => {
      if (!userId) return;
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select('id, username, display_name, city')
        .single();
      if (error) throw new Error(friendlyError(error.message));
      setProfile(data as Profile);
    },
    [userId],
  );

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      ready,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updateProfile,
    }),
    [session, profile, ready, signIn, signUp, signOut, resetPassword, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Name to show for the signed-in rider. */
export function useDisplayName(): string {
  const { profile, user } = useAuth();
  const fromMeta = (user?.user_metadata?.display_name as string | undefined)?.trim();
  return profile?.display_name || fromMeta || user?.email?.split('@')[0] || 'Rider';
}

/** Supabase messages → short, human ones. */
function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Wrong email or password.';
  if (m.includes('email not confirmed')) return 'Confirm your email first — check your inbox for the link.';
  if (m.includes('user already registered')) return 'There is already an account with this email. Sign in instead.';
  if (m.includes('password should be at least')) return 'Password must be at least 6 characters.';
  if (m.includes('unable to validate email') || m.includes('invalid format')) return 'That email address doesn’t look right.';
  if (m.includes('rate limit')) return 'Too many attempts. Wait a few minutes and try again.';
  if (m.includes('network request failed') || m.includes('fetch')) return 'No connection. Check your internet and try again.';
  return message;
}
