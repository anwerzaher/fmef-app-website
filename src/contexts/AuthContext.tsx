import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';

type Profile = {
  id: string;
  full_name: string | null;
  phone?: string | null;
  role: string;
  current_streak: number;
  longest_streak: number;
};

type PartSubscription = {
  active: boolean;
  examDate: string | null;
  endDate: string | null;
  subscriptionId: string | null;
};

type AuthContextType = {
  session: Session | null;
  profile: Profile | null;
  part1: PartSubscription;
  part2: PartSubscription;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    phone: string
  ) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  refreshSubscriptions: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setExamDate: (part: 1 | 2, date: string) => Promise<void>;
};

const EMPTY_PART: PartSubscription = { active: false, examDate: null, endDate: null, subscriptionId: null };

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [part1, setPart1] = useState<PartSubscription>(EMPTY_PART);
  const [part2, setPart2] = useState<PartSubscription>(EMPTY_PART);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        if (session) loadProfileAndSubs(session.user.id);
        else setLoading(false);
      })
      .catch((err) => {
        console.error('[Auth] خطأ في تحميل الجلسة:', err);
        setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) loadProfileAndSubs(session.user.id);
      else {
        setProfile(null);
        setPart1(EMPTY_PART);
        setPart2(EMPTY_PART);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadProfileAndSubs(userId: string) {
    try {
      const { data: profileData } = await supabase.from('profiles').select('*').eq('id', userId).single();
      setProfile(profileData);
      await loadSubscriptions(userId);
    } catch (err) {
      console.error('[Auth] خطأ في تحميل بيانات المستخدم:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadSubscriptions(userId: string) {
    const { data: subs } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const today = new Date().toISOString().split('T')[0];

    function findActive(part: 1 | 2): PartSubscription {
      const sub = (subs || []).find((s) => s.part === part && s.status === 'active' && s.end_date >= today);
      if (!sub) return EMPTY_PART;
      return { active: true, examDate: sub.exam_date, endDate: sub.end_date, subscriptionId: sub.id };
    }

    setPart1(findActive(1));
    setPart2(findActive(2));
  }

  const refreshSubscriptions = useCallback(async () => {
    if (session) await loadSubscriptions(session.user.id);
  }, [session]);

  const refreshProfile = useCallback(async () => {
    if (session) {
      const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      setProfile(data);
    }
  }, [session]);

  async function setExamDate(part: 1 | 2, date: string) {
    const sub = part === 1 ? part1 : part2;
    if (!sub.subscriptionId) return;
    await supabase.rpc('set_exam_date', { p_part: part, p_date: date });
    await refreshSubscriptions();
  }

  async function signIn(identifier: string, password: string) {
    let email = identifier.trim().toLowerCase();

    if (!email.includes('@')) {
      const { data: resolvedEmail, error: lookupError } = await supabase.rpc('get_email_by_phone', {
        p_phone: email,
      });
      if (lookupError || !resolvedEmail) {
        return { error: 'رقم الهاتف ده مش مسجّل. تأكد من الرقم أو سجّل دخول بالبريد الإلكتروني' };
      }
      email = resolvedEmail;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }

  async function signUp(email: string, password: string, fullName: string, phone: string) {
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      // بنبعت الاسم والهاتف مع بيانات الحساب كمان، عشان لو التأكيد
      // بالبريد مفعّل ومقدرناش نحفظ البروفايل دلوقتي، البيانات تفضل
      // متسجّلة ونقدر نكملها بعد التأكيد
      options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
    });
    if (error) return { error: error.message };

    // لو التأكيد بالبريد مفعّل في إعدادات Supabase، مفيش جلسة دلوقتي،
    // وبالتالي مش هنقدر نحفظ صف البروفايل (سياسات الحماية بتشترط
    // جلسة). بنوضح للمستخدم بدل ما يشوف خطأ غامض
    if (!data.session) {
      return { error: null, needsEmailConfirmation: true };
    }

    if (data.user) {
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({ id: data.user.id, full_name: fullName.trim(), phone: phone.trim(), email: cleanEmail }, { onConflict: 'id' });
      if (profileError) return { error: 'حصل خطأ في حفظ بياناتك: ' + profileError.message };
    }
    return { error: null };
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider
      value={{ session, profile, part1, part2, loading, signIn, signUp, signOut, refreshSubscriptions, refreshProfile, setExamDate }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
