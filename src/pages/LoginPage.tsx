import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../lib/theme';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('من فضلك أدخل البريد الإلكتروني أو رقم الهاتف، وكلمة المرور');
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await signIn(identifier, password);
    setLoading(false);

    if (error) {
      // رسائل Supabase بتيجي بالإنجليزي — بنترجم أشهرها لرسالة مفهومة
      if (error.toLowerCase().includes('invalid login')) {
        setError('البريد أو كلمة السر غلط. راجعهم وحاول تاني.');
      } else if (error.toLowerCase().includes('email not confirmed')) {
        setError('لازم تأكد بريدك الإلكتروني الأول من الرسالة اللي وصلتك.');
      } else {
        setError(error);
      }
      return;
    }
    navigate('/', { replace: true });
  }

  return (
    <div className="center-page">
      <img src="/icon.png" alt="FMEF" style={{ width: 84, height: 84, borderRadius: 20, margin: '0 auto 18px', display: 'block' }} />

      <div className="title" style={{ fontSize: 21 }}>
        Family Medicine
        <br />
        Egyptian Fellowship
      </div>
      <div className="subtitle">سجّل دخولك للمتابعة</div>

      <form onSubmit={handleLogin} noValidate>
        <input
          className="input"
          placeholder="البريد الإلكتروني أو رقم الهاتف"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoCapitalize="none"
          autoComplete="username"
          style={{ direction: 'ltr', textAlign: 'right' }}
        />

        <div style={{ position: 'relative' }}>
          <input
            className="input"
            placeholder="كلمة المرور"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            style={{ position: 'absolute', left: 12, top: 12, background: 'none', color: colors.textFaint, fontSize: 18 }}
            aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          >
            {showPassword ? '🙈' : '👁️'}
          </button>
        </div>

        {error && (
          <div style={{ color: colors.danger, fontSize: 13, textAlign: 'center', marginBottom: 12, lineHeight: 1.7 }}>{error}</div>
        )}

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'جاري الدخول...' : 'دخول'}
        </button>
      </form>

      <button className="link-center" style={{ color: colors.textDim, fontSize: 13 }} onClick={() => navigate('/forgot-password')}>
        نسيت كلمة السر؟
      </button>
      <button className="link-center" onClick={() => navigate('/signup')}>
        مفيش عندك حساب؟ اشترك دلوقتي
      </button>
    </div>
  );
}
