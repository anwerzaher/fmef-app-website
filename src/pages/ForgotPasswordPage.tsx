import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const value = identifier.trim();
    if (!value) {
      setError('اكتب بريدك الإلكتروني أو رقم هاتفك المسجّل');
      return;
    }
    setLoading(true);
    setError(null);
    let email = value;

    if (!email.includes('@')) {
      const { data: resolvedEmail, error: lookupError } = await supabase.rpc('get_email_by_phone', { p_phone: email });
      if (lookupError || !resolvedEmail) {
        setLoading(false);
        setError('رقم الهاتف ده مش مسجّل. جرّب تدخل بريدك الإلكتروني بدل منه.');
        return;
      }
      email = resolvedEmail;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password',
    });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="center-page">
        <div className="title">اتبعت الرابط ✓</div>
        <div className="subtitle">
          بعتنالك رابط استعادة كلمة السر على بريدك الإلكتروني. افتح الرسالة واضغط على الرابط عشان تحدد كلمة سر جديدة.
          <br />
          <br />
          لو مش لاقيها، شوف مجلد الـ Spam.
        </div>
        <button className="btn-primary" onClick={() => navigate('/login')}>
          رجوع لتسجيل الدخول
        </button>
      </div>
    );
  }

  return (
    <div className="center-page">
      <div className="title">نسيت كلمة السر؟</div>
      <div className="subtitle">اكتب بريدك الإلكتروني أو رقم هاتفك المسجّل، وهنبعتلك رابط تحدد بيه كلمة سر جديدة.</div>

      <form onSubmit={handleSend}>
        <input className="input" placeholder="البريد الإلكتروني أو رقم الهاتف" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        {error && <div style={{ color: 'var(--danger)', fontSize: 13, textAlign: 'center', marginBottom: 12 }}>{error}</div>}
        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'جاري الإرسال...' : 'إرسال رابط الاستعادة'}
        </button>
      </form>

      <button className="link-center" onClick={() => navigate('/login')}>
        رجوع لتسجيل الدخول
      </button>
    </div>
  );
}
