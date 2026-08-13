import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../components/UIProvider';
import { colors } from '../lib/theme';
import BottomNav from '../components/BottomNav';

export default function ProfilePage() {
  const { profile, session, part1, part2, signOut, refreshProfile } = useAuth();
  const [stats, setStats] = useState({ totalAttempts: 0, correctAttempts: 0, wrongCount: 0 });
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const { toast, confirm } = useUI();
  const navigate = useNavigate();

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setEditName(profile?.full_name || '');
    setEditPhone(profile?.phone || '');
  }, [profile]);

  async function saveProfile() {
    if (!editName.trim()) {
      toast('الاسم مينفعش يكون فاضي', 'error');
      return;
    }
    setSavingProfile(true);
    const { error } = await supabase.from('profiles').update({ full_name: editName.trim(), phone: editPhone.trim() }).eq('id', session?.user.id);
    setSavingProfile(false);
    if (error) {
      toast('حصل خطأ: ' + error.message, 'error');
      return;
    }
    setEditing(false);
    refreshProfile();
    toast('اتحفظت بياناتك بنجاح', 'success');
  }

  async function loadStats() {
    const { data: attempts } = await supabase.from('question_attempts').select('is_correct').eq('user_id', session?.user.id);
    const total = attempts?.length || 0;
    const correct = attempts?.filter((a) => a.is_correct).length || 0;
    setStats({ totalAttempts: total, correctAttempts: correct, wrongCount: total - correct });
  }

  const accuracy = stats.totalAttempts > 0 ? Math.round((stats.correctAttempts / stats.totalAttempts) * 100) : 0;

  return (
    <div className="page">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 24 }}>
        <div style={{ width: 72, height: 72, borderRadius: 36, background: colors.part2, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <span style={{ color: '#fff', fontSize: 28, fontWeight: 800 }}>{profile?.full_name?.charAt(0) || 'A'}</span>
        </div>
        <div style={{ color: colors.text, fontSize: 19, fontWeight: 700 }}>{profile?.full_name}</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: part1.active ? colors.part1 : colors.textFaint }}>{part1.active ? '✓ الجزء الأول مفعّل' : 'الجزء الأول غير مفعّل'}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: part2.active ? colors.part2 : colors.textFaint }}>{part2.active ? '✓ الجزء الثاني مفعّل' : 'الجزء الثاني غير مفعّل'}</span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <StatCard icon="🔥" value={profile?.current_streak || 0} label="يوم متواصل" />
        <StatCard icon="✅" value={`${accuracy}%`} label="نسبة الصح" />
        <StatCard icon="📄" value={stats.totalAttempts} label="سؤال محلول" />
      </div>

      <ActionCard icon="🎓" title="اختبار محاكاة شامل (Mock Exam)" subtitle="ورقتين × 100 سؤال · 60 ثانية للسؤال" onClick={() => navigate('/quiz/mock')} />
      <ActionCard icon="🔁" title="مراجعة الأسئلة الخطأ" subtitle={`${stats.wrongCount} سؤال محتاج مراجعة`} onClick={() => navigate('/wrong-answers')} />
      <ActionCard icon="✏️" title="تعديل بياناتي" subtitle="غيّر اسمك أو رقم هاتفك" onClick={() => setEditing(true)} />
      <ActionCard icon="🔔" title="الإشعارات" subtitle="كل الإشعارات اللي وصلتك" onClick={() => navigate('/notifications')} />
      <ActionCard icon="💬" title="الشكاوى والدعم" subtitle="عندك مشكلة أو استفسار؟ ابعتلنا" onClick={() => navigate('/complaints')} />

      <button
        style={{ width: '100%', textAlign: 'center', padding: 16, marginTop: 10, background: 'none', color: colors.danger, fontWeight: 700 }}
        onClick={async () => {
          const ok = await confirm('هتحتاج تسجّل دخول تاني عشان ترجع لحسابك.', { title: 'تسجيل الخروج', confirmText: 'خروج' });
          if (ok) signOut();
        }}
      >
        تسجيل الخروج
      </button>

      {editing && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 30, zIndex: 50 }}>
          <div style={{ background: colors.surface, borderRadius: 16, padding: 20, border: `1px solid ${colors.border}`, width: '100%', maxWidth: 380 }}>
            <div style={{ color: colors.text, fontWeight: 800, fontSize: 17, textAlign: 'center', marginBottom: 18 }}>تعديل بياناتي</div>
            <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="الاسم بالكامل" />
            <input className="input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="رقم الهاتف" type="tel" />
            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setEditing(false)}>إلغاء</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={saveProfile} disabled={savingProfile}>{savingProfile ? 'جاري الحفظ...' : 'حفظ'}</button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}

function StatCard({ icon, value, label }: any) {
  return (
    <div style={{ flex: 1, background: colors.surface, borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <span style={{ color: colors.text, fontSize: 18, fontWeight: 800 }}>{value}</span>
      <span style={{ color: colors.textDim, fontSize: 11, textAlign: 'center' }}>{label}</span>
    </div>
  );
}

function ActionCard({ icon, title, subtitle, onClick }: any) {
  return (
    <button className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'right', background: colors.surface }} onClick={onClick}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ color: colors.text, fontSize: 14, fontWeight: 700 }}>{title}</div>
        <div style={{ color: colors.textDim, fontSize: 12, marginTop: 2 }}>{subtitle}</div>
      </div>
      <span style={{ color: colors.textFaint }}>‹</span>
    </button>
  );
}
