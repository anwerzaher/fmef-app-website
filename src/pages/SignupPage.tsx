import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { colors } from '../lib/theme';

export default function SignupPage() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const { signUp } = useAuth();
  const navigate = useNavigate();

  async function notifyAdminNewSignup(name: string) {
    try {
      await supabase.rpc('notify_admins', {
        p_title: 'تسجيل جديد 👋',
        p_body: `${name} عمل حساب جديد من الموقع`,
      });
    } catch (err) {
      console.error('[Signup] خطأ في إشعار الأدمن:', err);
    }
  }

  function validate() {
    if (!fullName.trim() || !phone.trim() || !email.trim() || !password) {
      return 'من فضلك أكمل كل البيانات (الاسم، رقم الهاتف، البريد، كلمة السر)';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'البريد الإلكتروني شكله مش مظبوط، راجعه تاني';
    }
    // أرقام مصرية: 11 رقم تبدأ بـ 01، مع السماح بمسافات أو شرطات
    const digits = phone.replace(/[\s-]/g, '');
    if (!/^01[0-9]{9}$/.test(digits)) {
      return 'رقم الهاتف لازم يكون 11 رقم ويبدأ بـ 01';
    }
    if (password.length < 8) {
      return 'كلمة السر لازم تكون 8 أحرف على الأقل عشان حسابك يبقى آمن';
    }
    return null;
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError(null);
    const result = await signUp(email, password, fullName, phone.replace(/[\s-]/g, ''));
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.needsEmailConfirmation) {
      setNeedsConfirmation(true);
      return;
    }
    notifyAdminNewSignup(fullName.trim());
    navigate('/');
  }

  if (needsConfirmation) {
    return (
      <div className="center-page" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>📧</div>
        <div className="title">فاضل خطوة واحدة</div>
        <div className="subtitle">
          بعتنالك رسالة تأكيد على بريدك الإلكتروني. افتحها واضغط على رابط التأكيد، وبعدها سجّل دخولك عادي.
          <br />
          <br />
          لو مش لاقي الرسالة، شوف مجلد الـ Spam.
        </div>
        <button className="btn-primary" onClick={() => navigate('/login')}>رجوع لتسجيل الدخول</button>
      </div>
    );
  }

  return (
    <div className="page no-nav" style={{ paddingTop: 40 }}>
      <div className="title">إنشاء حساب</div>
      <div className="subtitle">
        تقدر تستخدم بنك الأسئلة والاختبارات مجانًا فورًا. فيديوهات الشرح متاحة بالاشتراك، وتقدر تشترك في أي وقت لاحقًا.
      </div>

      <form onSubmit={handleSignup} noValidate>
        <input
          className="input"
          placeholder="الاسم بالكامل"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          maxLength={80}
        />
        <input
          className="input"
          placeholder="رقم الهاتف (01xxxxxxxxx)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={15}
          style={{ direction: 'ltr', textAlign: 'right' }}
        />
        <input
          className="input"
          placeholder="البريد الإلكتروني"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          style={{ direction: 'ltr', textAlign: 'right' }}
        />

        <div style={{ position: 'relative' }}>
          <input
            className="input"
            placeholder="كلمة المرور (8 أحرف على الأقل)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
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
          {loading ? 'جاري الإنشاء...' : 'إنشاء الحساب'}
        </button>
      </form>

      <button className="link-center" onClick={() => navigate('/login')}>
        عندك حساب بالفعل؟ سجّل دخول
      </button>
    </div>
  );
}
