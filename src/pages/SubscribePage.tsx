import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useUI } from '../components/UIProvider';
import { colors } from '../lib/theme';

type Method = 'instapay' | 'vodafone_cash';

const MAX_RECEIPT_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

export default function SubscribePage() {
  const { session, profile, part1, part2, refreshSubscriptions } = useAuth();
  const location = useLocation() as any;
  const { toast } = useUI();
  const navigate = useNavigate();

  const initialPart = location.state?.part;
  const [selectedParts, setSelectedParts] = useState<number[]>(initialPart === 2 ? [2] : [1]);
  const [paymentMethod, setPaymentMethod] = useState<Method | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [pendingParts, setPendingParts] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadSettings();
    loadPending();
    // تنظيف رابط المعاينة المؤقت عشان مايفضلش ماخد ذاكرة
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadSettings() {
    const { data } = await supabase.from('app_settings').select('*');
    const map = Object.fromEntries((data || []).map((r: any) => [r.key, r.value]));
    setSettings(map);
    if (map.instapay_enabled !== 'false') setPaymentMethod('instapay');
    else if (map.vodafone_enabled !== 'false') setPaymentMethod('vodafone_cash');
    setLoadingSettings(false);
  }

  // بنعرض للمستخدم لو عنده طلب معلّق بالفعل بدل ما يبعت طلب مكرر
  // ويستنى من غير ما يعرف إن طلبه الأول لسه تحت المراجعة
  async function loadPending() {
    const { data } = await supabase
      .from('subscriptions')
      .select('part, status')
      .eq('user_id', session?.user.id)
      .eq('status', 'pending');
    setPendingParts((data || []).map((s: any) => s.part));
  }

  function isEnabled(method: Method) {
    return settings[`${method}_enabled`] !== 'false';
  }

  function currentPrice() {
    if (!paymentMethod) return 0;
    const sizeKey = selectedParts.length === 2 ? 'both' : selectedParts.includes(1) ? 'part1' : 'part2';
    return Number(settings[`${paymentMethod}_${sizeKey}_price`]) || 0;
  }

  function currentNumber() {
    return paymentMethod === 'instapay' ? settings.instapay_number : settings.vodafone_cash_number;
  }

  function togglePart(part: number) {
    setSelectedParts((prev) => (prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part]));
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // التحقق من نوع وحجم الملف قبل الرفع، بدل ما المستخدم يستنى رفع
    // ملف 40 ميجا وبعدين يفشل، أو يرفع ملف مش صورة أصلاً
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast('لازم ترفع صورة (JPG أو PNG)', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_RECEIPT_MB * 1024 * 1024) {
      toast(`حجم الصورة كبير — الحد الأقصى ${MAX_RECEIPT_MB} ميجا`, 'error');
      e.target.value = '';
      return;
    }

    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  }

  async function copyNumber() {
    const num = currentNumber();
    if (!num) return;
    try {
      await navigator.clipboard.writeText(num);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('مش قادرين ننسخ الرقم — انسخه يدويًا', 'error');
    }
  }

  async function handleSubmit() {
    if (selectedParts.length === 0) {
      toast('اختار جزء واحد على الأقل', 'error');
      return;
    }
    if (!paymentMethod) {
      toast('اختار وسيلة الدفع', 'error');
      return;
    }
    if (!receiptFile) {
      toast('ارفع صورة إيصال الدفع', 'error');
      return;
    }

    const alreadyActive = selectedParts.filter((p) => (p === 1 ? part1.active : part2.active));
    if (alreadyActive.length > 0) {
      toast('عندك اشتراك مفعّل بالفعل في الجزء ده', 'error');
      return;
    }
    const duplicate = selectedParts.filter((p) => pendingParts.includes(p));
    if (duplicate.length > 0) {
      toast('عندك طلب لسه تحت المراجعة للجزء ده — استنى الرد الأول', 'error');
      return;
    }

    setLoading(true);

    const ext = receiptFile.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `${session?.user.id}_${Date.now()}.${ext}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('receipts')
      .upload(fileName, receiptFile, { contentType: receiptFile.type });

    if (uploadError) {
      setLoading(false);
      toast('فشل رفع الإيصال: ' + uploadError.message, 'error');
      return;
    }

    const receiptUrl = supabase.storage.from('receipts').getPublicUrl(uploadData.path).data.publicUrl;

    const rows = selectedParts.map((part) => ({
      user_id: session?.user.id,
      part,
      status: 'pending',
      payment_method: paymentMethod,
      receipt_image_url: receiptUrl,
    }));
    const { error: subError } = await supabase.from('subscriptions').insert(rows);
    setLoading(false);

    if (subError) {
      // القيد الفريد في قاعدة البيانات بيمنع الطلبات المكررة
      if (subError.code === '23505') {
        toast('عندك طلب لسه تحت المراجعة للجزء ده', 'error');
        loadPending();
        return;
      }
      toast('فشل إرسال طلب الاشتراك: ' + subError.message, 'error');
      return;
    }

    try {
      await supabase.rpc('notify_admins', {
        p_title: 'طلب اشتراك جديد 💳',
        p_body: `${profile?.full_name || 'مستخدم'} طلب اشتراك في ${selectedParts.length === 2 ? 'الجزئين' : 'الجزء ' + selectedParts[0]}`,
      });
    } catch (err) {
      console.error('[Subscribe] خطأ في إشعار الأدمن:', err);
    }

    await refreshSubscriptions();
    toast('تم استلام طلبك — هيتم مراجعة الإيصال وتفعيل اشتراكك قريب', 'success');
    navigate('/');
  }

  const availableMethods: Method[] = (['instapay', 'vodafone_cash'] as Method[]).filter(isEnabled);

  if (loadingSettings) {
    return (
      <div className="page no-nav">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="page no-nav">
      <div className="header-row">
        <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
        <div className="header-title">اشترك دلوقتي</div>
        <span style={{ width: 26 }} />
      </div>

      {pendingParts.length > 0 && (
        <div
          style={{
            background: 'rgba(227,189,110,0.12)', border: `1px solid ${colors.warning}`,
            borderRadius: 10, padding: 12, marginBottom: 16,
          }}
        >
          <div style={{ color: colors.warning, fontSize: 13, fontWeight: 700, textAlign: 'right', lineHeight: 1.7 }}>
            ⏳ عندك طلب اشتراك تحت المراجعة حاليًا لـ{pendingParts.length === 2 ? 'لجزئين' : ' الجزء ' + pendingParts[0]}.
            هيتفعّل أول ما نراجع الإيصال.
          </div>
        </div>
      )}

      <div style={{ color: colors.textDim, fontSize: 13, marginBottom: 8, textAlign: 'right' }}>
        عايز تشترك في أنهي جزء؟ (تقدر تختار الاتنين)
      </div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        {[1, 2].map((p) => {
          const active = selectedParts.includes(p);
          const accent = p === 1 ? colors.part1 : colors.part2;
          const dim = p === 1 ? colors.part1Dim : colors.part2Dim;
          return (
            <button
              key={p}
              style={{
                flex: 1, padding: 14, borderRadius: 10, border: `1.5px solid ${accent}`,
                background: active ? dim : 'transparent', color: active ? accent : colors.text, fontWeight: 700,
              }}
              onClick={() => togglePart(p)}
            >
              {active ? '✓ ' : ''}{p === 1 ? 'الجزء الأول' : 'الجزء الثاني'}
            </button>
          );
        })}
      </div>

      {availableMethods.length === 0 ? (
        <div style={{ color: colors.warning, textAlign: 'center', margin: '20px 0', lineHeight: 1.8 }}>
          الاشتراك مقفول مؤقتًا، حاول تاني بعدين أو كلّمنا من صفحة الدعم.
        </div>
      ) : (
        <>
          <div style={{ color: colors.textDim, fontSize: 13, marginBottom: 8, textAlign: 'right' }}>وسيلة الدفع</div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            {availableMethods.map((m) => (
              <button
                key={m}
                style={{
                  flex: 1, padding: 14, borderRadius: 10, border: `1px solid ${paymentMethod === m ? colors.part2 : colors.border}`,
                  background: paymentMethod === m ? colors.part2 : 'transparent',
                  color: paymentMethod === m ? colors.bg : colors.text, fontWeight: 700,
                }}
                onClick={() => setPaymentMethod(m)}
              >
                {m === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}
              </button>
            ))}
          </div>

          <div
            style={{
              background: colors.part2Dim, border: `1px solid ${colors.part2}`,
              borderRadius: 10, padding: 16, marginBottom: 20, textAlign: 'center',
            }}
          >
            <div style={{ color: colors.textDim, fontSize: 12, marginBottom: 6 }}>المبلغ المطلوب</div>
            <div style={{ color: colors.part2, fontSize: 22, fontWeight: 800 }}>{currentPrice()} جنيه</div>
            <div style={{ height: 1, background: colors.border, margin: '12px 0' }} />
            <div style={{ color: colors.textDim, fontSize: 12, marginBottom: 8 }}>حوّل المبلغ على الرقم ده:</div>
            <div style={{ color: colors.part2, fontSize: 20, fontWeight: 800, letterSpacing: 1, direction: 'ltr' }}>
              {currentNumber() || '—'}
            </div>
            <button
              style={{
                marginTop: 10, background: 'transparent', border: `1px solid ${colors.part2}`,
                color: colors.part2, borderRadius: 8, padding: '6px 16px', fontSize: 12, fontWeight: 700,
              }}
              onClick={copyNumber}
            >
              {copied ? 'اتنسخ ✓' : 'نسخ الرقم'}
            </button>
          </div>

          <div style={{ color: colors.textDim, fontSize: 13, marginBottom: 8, textAlign: 'right' }}>
            ارفع صورة إيصال الدفع {selectedParts.length === 2 ? '(بقيمة الجزئين مع بعض)' : ''}
          </div>
          <label
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 100,
              background: colors.surface2, borderRadius: 12, border: `1px dashed ${colors.border}`,
              marginBottom: 8, cursor: 'pointer', overflow: 'hidden',
            }}
          >
            {receiptPreview ? (
              <img src={receiptPreview} alt="إيصال الدفع" style={{ width: '100%', maxHeight: 240, objectFit: 'contain' }} />
            ) : (
              <span style={{ color: colors.textDim }}>اضغط لرفع صورة الإيصال</span>
            )}
            <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
          </label>
          <div style={{ color: colors.textFaint, fontSize: 11, textAlign: 'right', marginBottom: 20 }}>
            صور بصيغة JPG أو PNG، بحد أقصى {MAX_RECEIPT_MB} ميجا
          </div>

          <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? 'جاري الإرسال...' : 'إرسال طلب الاشتراك'}
          </button>
        </>
      )}
    </div>
  );
}
