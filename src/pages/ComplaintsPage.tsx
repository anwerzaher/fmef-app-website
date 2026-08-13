import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../components/UIProvider';
import { colors } from '../lib/theme';
import BottomNav from '../components/BottomNav';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  open: { label: 'قيد الانتظار', color: colors.warning },
  in_progress: { label: 'بيتم النظر فيها', color: colors.part2 },
  resolved: { label: 'اتحلت', color: colors.success },
};

const MAX_IMAGE_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

export default function ComplaintsPage() {
  const { session, profile } = useAuth();
  const { toast } = useUI();

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [openComplaint, setOpenComplaint] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadComplaints();
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // تحديث لحظي: أول ما الدعم الفني يرد، الرد يظهر فورًا من غير ما
  // المستخدم يقفل المحادثة ويفتحها تاني
  useEffect(() => {
    if (!openComplaint) return;
    const channel = supabase
      .channel(`complaint_${openComplaint.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'complaint_messages', filter: `complaint_id=eq.${openComplaint.id}` },
        (payload) => {
          setMessages((prev) => (prev.some((m) => m.id === (payload.new as any).id) ? prev : [...prev, payload.new]));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [openComplaint]);

  async function loadComplaints() {
    const { data, error } = await supabase.from('complaints').select('*').order('created_at', { ascending: false });
    if (error) console.error('[Complaints] خطأ:', error);
    setComplaints(data || []);
    setLoading(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast('لازم ترفع صورة (JPG أو PNG)', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast(`حجم الصورة كبير — الحد الأقصى ${MAX_IMAGE_MB} ميجا`, 'error');
      e.target.value = '';
      return;
    }
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function uploadImage(): Promise<string | null> {
    if (!imageFile || !session) return null;
    const ext = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `${session.user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('complaint-images').upload(fileName, imageFile, { contentType: imageFile.type });
    if (error) {
      console.error('[Complaints] خطأ في رفع الصورة:', error);
      return null;
    }
    return fileName;
  }

  async function sendComplaint() {
    if (!subject.trim() || !message.trim()) {
      toast('اكتب موضوع الشكوى ونصها الأول', 'error');
      return;
    }
    setSending(true);

    let imagePath: string | null = null;
    if (imageFile) {
      imagePath = await uploadImage();
      if (!imagePath) {
        // الصورة فشلت لكن الشكوى نفسها مهمة — بنكمّل من غيرها وننبّه
        toast('الصورة مرفعتش، هنبعت الشكوى من غيرها', 'error');
      }
    }

    const { error } = await supabase.from('complaints').insert({
      user_id: session?.user.id,
      subject: subject.trim(),
      message: message.trim(),
      image_url: imagePath,
    });

    if (error) {
      setSending(false);
      toast('حصل خطأ: ' + error.message, 'error');
      return;
    }

    try {
      await supabase.rpc('notify_admins', {
        p_title: 'شكوى جديدة 📩',
        p_body: `${profile?.full_name || 'مستخدم'}: ${subject.trim()}`,
      });
    } catch (err) {
      console.error('[Complaints] خطأ في إشعار الأدمن:', err);
    }

    setSending(false);
    setSubject('');
    setMessage('');
    setImageFile(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    setShowForm(false);
    loadComplaints();
    toast('شكواك وصلت وهيتم الرد عليها في أقرب وقت', 'success');
  }

  async function openThread(complaint: any) {
    setOpenComplaint(complaint);
    setLoadingThread(true);
    const { data } = await supabase
      .from('complaint_messages')
      .select('*')
      .eq('complaint_id', complaint.id)
      .order('created_at', { ascending: true });
    setMessages(data || []);
    setLoadingThread(false);
  }

  async function sendMessage() {
    const body = newMessage.trim();
    if (!body || !openComplaint || sendingMessage) return;
    setSendingMessage(true);
    const { error } = await supabase.from('complaint_messages').insert({
      complaint_id: openComplaint.id,
      sender_id: session?.user.id,
      sender_role: 'user',
      body,
    });
    setSendingMessage(false);
    if (error) {
      toast('الرسالة معتبعتش، حاول تاني', 'error');
      return;
    }
    setNewMessage('');
  }

  if (openComplaint) {
    const statusInfo = STATUS_LABELS[openComplaint.status] || STATUS_LABELS.open;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
        <div className="header-row" style={{ padding: '40px 20px 12px', marginBottom: 0, flexShrink: 0 }}>
          <button className="icon-btn" onClick={() => setOpenComplaint(null)}>›</button>
          <div className="header-title">{openComplaint.subject}</div>
          <span style={{ width: 26 }} />
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <span className="badge" style={{ background: statusInfo.color + '22', color: statusInfo.color }}>{statusInfo.label}</span>
          </div>

          <Bubble role="user" text={openComplaint.message} />

          {loadingThread ? (
            <div className="spinner" />
          ) : (
            messages.map((m) => <Bubble key={m.id} role={m.sender_role} text={m.body} />)
          )}
          <div ref={threadEndRef} />
        </div>

        {openComplaint.status !== 'resolved' ? (
          <div style={{ display: 'flex', gap: 10, padding: 16, borderTop: `1px solid ${colors.border}`, flexShrink: 0 }}>
            <input
              className="input"
              style={{ marginBottom: 0, flex: 1 }}
              placeholder="اكتب رسالتك..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
            />
            <button
              style={{ width: 44, height: 46, borderRadius: 12, background: colors.part2, color: colors.bg, flexShrink: 0, fontSize: 18 }}
              onClick={sendMessage}
              disabled={sendingMessage || !newMessage.trim()}
              aria-label="إرسال"
            >
              ➤
            </button>
          </div>
        ) : (
          <div style={{ padding: 16, textAlign: 'center', color: colors.textFaint, fontSize: 13, borderTop: `1px solid ${colors.border}` }}>
            الشكوى دي اتقفلت. لو لسه محتاج مساعدة، افتح شكوى جديدة.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="page">
      <div className="header-row">
        <span style={{ width: 26 }} />
        <div className="header-title">الشكاوى والدعم</div>
        <span style={{ width: 26 }} />
      </div>

      {!showForm ? (
        <button className="btn-primary" style={{ marginBottom: 24 }} onClick={() => setShowForm(true)}>
          + إرسال شكوى جديدة
        </button>
      ) : (
        <div className="card" style={{ background: colors.surface, marginBottom: 24 }}>
          <input className="input" placeholder="موضوع الشكوى (مثال: مشكلة في الدفع)" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} />
          <textarea className="input" style={{ minHeight: 110, resize: 'vertical' }} placeholder="اكتب تفاصيل شكواك هنا..." value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} />

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 4px', marginBottom: 10, cursor: 'pointer' }}>
            <span>📎</span>
            <span style={{ color: colors.part2, fontSize: 13, fontWeight: 700 }}>
              {imageFile ? 'تغيير الصورة المرفقة' : 'إرفاق صورة (اختياري)'}
            </span>
            <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
          </label>
          {imagePreview && (
            <img src={imagePreview} alt="مرفق" style={{ width: '100%', maxHeight: 180, objectFit: 'contain', borderRadius: 10, marginBottom: 12 }} />
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowForm(false)}>إلغاء</button>
            <button className="btn-primary" style={{ flex: 1 }} onClick={sendComplaint} disabled={sending}>
              {sending ? 'جاري الإرسال...' : 'إرسال'}
            </button>
          </div>
        </div>
      )}

      <div style={{ color: colors.textDim, fontSize: 14, fontWeight: 700, textAlign: 'right', marginBottom: 12 }}>شكاواك السابقة</div>

      {loading ? (
        <div className="spinner" />
      ) : complaints.length === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 30 }}>
          <div style={{ fontSize: 34, marginBottom: 10 }}>💬</div>
          <div style={{ color: colors.textFaint, lineHeight: 1.8 }}>لسه معملتش أي شكوى — لو واجهتك أي مشكلة إحنا موجودين</div>
        </div>
      ) : (
        complaints.map((c) => {
          const statusInfo = STATUS_LABELS[c.status] || STATUS_LABELS.open;
          return (
            <button key={c.id} className="card" style={{ width: '100%', textAlign: 'right', background: colors.surface }} onClick={() => openThread(c)}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                <span style={{ color: colors.text, fontSize: 15, fontWeight: 700, flex: 1 }}>{c.subject}</span>
                <span className="badge" style={{ background: statusInfo.color + '22', color: statusInfo.color, flexShrink: 0 }}>{statusInfo.label}</span>
              </div>
              <div
                style={{
                  color: colors.textDim, fontSize: 13, lineHeight: 1.6, marginBottom: 8,
                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any, overflow: 'hidden',
                }}
              >
                {c.message}
              </div>
              <div style={{ color: colors.textFaint, fontSize: 11, textAlign: 'left' }}>
                {new Date(c.created_at).toLocaleDateString('ar-EG')}
              </div>
            </button>
          );
        })
      )}

      <BottomNav />
    </div>
  );
}

function Bubble({ role, text }: { role: string; text: string }) {
  const isAdmin = role === 'admin';
  return (
    <div style={{ display: 'flex', justifyContent: isAdmin ? 'flex-start' : 'flex-end', marginBottom: 10 }}>
      <div
        style={{
          background: isAdmin ? colors.part2Dim : colors.surface,
          border: `1px solid ${isAdmin ? colors.part2 : colors.border}`,
          borderRadius: 12, padding: 14, maxWidth: '85%',
        }}
      >
        {isAdmin && <div style={{ color: colors.part2, fontSize: 11, fontWeight: 700, textAlign: 'right', marginBottom: 4 }}>الدعم الفني</div>}
        <div style={{ color: colors.text, fontSize: 14, textAlign: 'right', lineHeight: 1.7, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{text}</div>
      </div>
    </div>
  );
}
