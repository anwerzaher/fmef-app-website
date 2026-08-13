import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { colors, partColor, partDimColor } from '../lib/theme';
import BottomNav from '../components/BottomNav';

function daysRemaining(examDate: string | null) {
  if (!examDate) return null;
  const now = new Date();
  const exam = new Date(examDate + 'T09:00:00');
  const diff = exam.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

export default function PartsPage() {
  const { profile, part1, part2, refreshSubscriptions, setExamDate } = useAuth();
  const [freeBranches, setFreeBranches] = useState<any[]>([]);
  const [editingPart, setEditingPart] = useState<1 | 2 | null>(null);
  const today = new Date();
  const [selDay, setSelDay] = useState(today.getDate());
  const [selMonth, setSelMonth] = useState(today.getMonth() + 1);
  const [selYear, setSelYear] = useState(today.getFullYear());
  const navigate = useNavigate();

  useEffect(() => {
    refreshSubscriptions();
    loadFreeBranches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadFreeBranches() {
    const { data } = await supabase.from('branches').select('*').eq('is_free', true).order('order_index');
    setFreeBranches(data || []);
  }

  function openDateEditor(part: 1 | 2, current: string | null) {
    if (current) {
      const [y, m, d] = current.split('-').map(Number);
      setSelYear(y);
      setSelMonth(m);
      setSelDay(d);
    } else {
      setSelYear(today.getFullYear());
      setSelMonth(today.getMonth() + 1);
      setSelDay(today.getDate());
    }
    setEditingPart(part);
  }

  async function saveDate() {
    if (!editingPart) return;
    const normalized = `${selYear}-${String(selMonth).padStart(2, '0')}-${String(selDay).padStart(2, '0')}`;
    await setExamDate(editingPart, normalized);
    setEditingPart(null);
  }

  const maxDay = daysInMonth(selYear, selMonth);
  const years = [today.getFullYear(), today.getFullYear() + 1, today.getFullYear() + 2];

  return (
    <div className="page">
      <div className="header-row" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: colors.surface, borderRadius: 20, padding: '6px 12px', border: `1px solid ${colors.border}` }}>
          <span>🔥</span>
          <span style={{ fontWeight: 700, fontSize: 13 }}>{profile?.current_streak || 0}</span>
        </div>
        <div style={{ fontWeight: 700, fontSize: 18 }}>أهلاً {profile?.full_name?.split(' ')[0] || ''} 👋</div>
      </div>

      <PartCard part={1} sub={part1} navigate={navigate} onEditDate={() => openDateEditor(1, part1.examDate)} />
      <PartCard part={2} sub={part2} navigate={navigate} onEditDate={() => openDateEditor(2, part2.examDate)} />

      {freeBranches.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ color: colors.textDim, fontSize: 13, fontWeight: 500, marginBottom: 10, textAlign: 'right' }}>جرّب مجانًا 🎁</div>
          {freeBranches.map((b) => (
            <button
              key={b.id}
              className="card"
              style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', background: colors.surface, cursor: 'pointer' }}
              onClick={() => navigate(`/branch/${b.id}`)}
            >
              <span>▶️</span>
              <span style={{ flex: 1, color: colors.text, fontWeight: 600, fontSize: 14, textAlign: 'right' }}>{b.name}</span>
              <span style={{ color: colors.textFaint }}>‹</span>
            </button>
          ))}
        </div>
      )}

      {editingPart !== null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 50 }}>
          <div style={{ background: colors.surface, borderRadius: 16, padding: 20, border: `1px solid ${colors.border}`, width: '100%', maxWidth: 400 }}>
            <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 17, marginBottom: 16 }}>حدد معاد امتحانك</div>

            <div style={{ color: colors.textDim, fontSize: 12, fontWeight: 700, textAlign: 'right', marginBottom: 8 }}>اليوم</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                <Chip key={d} active={selDay === d} onClick={() => setSelDay(d)}>{d}</Chip>
              ))}
            </div>

            <div style={{ color: colors.textDim, fontSize: 12, fontWeight: 700, textAlign: 'right', marginBottom: 8 }}>الشهر</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {MONTHS_AR.map((name, i) => (
                <Chip key={name} active={selMonth === i + 1} onClick={() => {
                  setSelMonth(i + 1);
                  if (selDay > daysInMonth(selYear, i + 1)) setSelDay(daysInMonth(selYear, i + 1));
                }}>{name}</Chip>
              ))}
            </div>

            <div style={{ color: colors.textDim, fontSize: 12, fontWeight: 700, textAlign: 'right', marginBottom: 8 }}>السنة</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
              {years.map((y) => (
                <Chip key={y} active={selYear === y} onClick={() => {
                  setSelYear(y);
                  if (selDay > daysInMonth(y, selMonth)) setSelDay(daysInMonth(y, selMonth));
                }}>{y}</Chip>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setEditingPart(null)}>إلغاء</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={saveDate}>حفظ</button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}

function Chip({ active, onClick, children }: any) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '8px 14px',
        borderRadius: 10,
        background: active ? colors.part2 : colors.surface2,
        color: active ? colors.bg : colors.textDim,
        fontWeight: active ? 700 : 500,
        fontSize: 13,
        border: `1px solid ${active ? colors.part2 : colors.border}`,
      }}
    >
      {children}
    </button>
  );
}

function PartCard({ part, sub, navigate, onEditDate }: any) {
  const accent = partColor(part);
  const dim = partDimColor(part);
  const days = daysRemaining(sub.examDate);
  const subDaysLeft = sub.endDate ? Math.ceil((new Date(sub.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;
  const showRenewalWarning = subDaysLeft !== null && subDaysLeft <= 30 && subDaysLeft >= 0;

  if (!sub.active) {
    return (
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, borderWidth: 1.5 }}>
        <button
          style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, background: 'none', textAlign: 'right' }}
          onClick={() => navigate(`/branches/${part}`)}
        >
          <div style={{ width: 44, height: 44, borderRadius: 22, background: colors.surface2, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ color: colors.textFaint, fontSize: 20, fontWeight: 800 }}>{part}</span>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ color: colors.textFaint, fontSize: 11 }}>{part === 1 ? 'First Part' : '2nd Part'}</div>
            <div style={{ color: colors.text, fontSize: 16, fontWeight: 600, marginTop: 2 }}>{part === 1 ? 'الجزء الأول' : 'الجزء الثاني'}</div>
            <div style={{ color: colors.textFaint, fontSize: 11, marginTop: 3 }}>مذاكرة وأسئلة متاحة — الفيديوهات محتاجة اشتراك</div>
          </div>
        </button>
        <button
          style={{ background: colors.part2, borderRadius: 10, padding: '10px 16px', color: colors.bg, fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap' }}
          onClick={() => navigate('/subscribe', { state: { part } })}
        >
          اشترك
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', borderWidth: 1.5, borderColor: accent }}>
      <button style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 16, width: '100%', background: 'none', textAlign: 'right' }} onClick={() => navigate(`/branches/${part}`)}>
        <div style={{ width: 44, height: 44, borderRadius: 22, background: dim, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <span style={{ color: accent, fontSize: 20, fontWeight: 800 }}>{part}</span>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ color: colors.textFaint, fontSize: 11 }}>{part === 1 ? 'First Part' : '2nd Part'}</div>
          <div style={{ color: colors.text, fontSize: 16, fontWeight: 600, marginTop: 2 }}>{part === 1 ? 'الجزء الأول' : 'الجزء الثاني'}</div>
        </div>
        <span style={{ color: colors.textFaint }}>‹</span>
      </button>

      <button
        onClick={onEditDate}
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, width: '100%', borderTop: `1px solid ${colors.border}`, background: colors.surface2 }}
      >
        {days !== null ? (
          <span style={{ flex: 1, color: colors.text, fontSize: 13, textAlign: 'right' }}>باقي {days} يوم على امتحانك</span>
        ) : (
          <span style={{ flex: 1, color: accent, fontSize: 13, textAlign: 'right' }}>حدد معاد امتحانك دلوقتي</span>
        )}
        <span style={{ color: colors.textFaint, fontSize: 12 }}>✎</span>
      </button>

      {showRenewalWarning && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, background: 'rgba(227,189,110,0.12)', borderTop: `1px solid ${colors.border}` }}>
          <span style={{ color: colors.warning }}>⚠️</span>
          <span style={{ flex: 1, color: colors.warning, fontSize: 12, fontWeight: 700, textAlign: 'right' }}>
            {subDaysLeft === 0 ? 'اشتراكك بينتهي النهاردة — جدّده عشان متفقدش المحتوى' : `باقي ${subDaysLeft} يوم على انتهاء اشتراكك`}
          </span>
        </div>
      )}
    </div>
  );
}
