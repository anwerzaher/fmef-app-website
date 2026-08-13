import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (!password || password.length < 6) {
      setError('كلمة السر لازم تكون 6 أحرف على الأقل');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا السر مش متطابقتين');
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setError('الرابط ممكن يكون منتهي الصلاحية. اطلب رابط استعادة جديد وحاول تاني. ' + error.message);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="center-page">
        <div className="title">تم ✓</div>
        <div className="subtitle">اتغيّرت كلمة السر بنجاح، سجّل دخول بيها دلوقتي.</div>
        <button className="btn-primary" onClick={() => navigate('/login')}>
          تسجيل الدخول
        </button>
      </div>
    );
  }

  return (
    <div className="center-page">
      <div className="title">حدد كلمة سر جديدة</div>
      <div className="subtitle">اكتب كلمة السر الجديدة اللي هتستخدمها من دلوقتي فصاعدًا.</div>

      <form onSubmit={handleReset}>
        <input className="input" type="password" placeholder="كلمة السر الجديدة" value={password} onChange={(e) => setPassword(e.target.value)} />
        <input className="input" type="password" placeholder="أكّد كلمة السر" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        {error && <div style={{ color: 'var(--danger)', fontSize: 13, textAlign: 'center', marginBottom: 12 }}>{error}</div>}
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'جاري الحفظ...' : 'حفظ كلمة السر الجديدة'}
        </button>
      </form>
    </div>
  );
}
