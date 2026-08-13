import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../components/UIProvider';
import { colors } from '../lib/theme';

export default function VideoPlayerPage() {
  const { videoId } = useParams();
  const { session } = useAuth();
  const { toast } = useUI();
  const navigate = useNavigate();

  const [video, setVideo] = useState<any>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [savingComplete, setSavingComplete] = useState(false);
  const [secureUrl, setSecureUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // بنجيب بيانات الفيديو من قاعدة البيانات بدل الاعتماد على بيانات
  // مؤقتة بتضيع مع أي تحديث للصفحة
  const load = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    setAccessError(null);

    const { data: videoData } = await supabase
      .from('videos_public')
      .select('id, title, pdf_url, pdf_name')
      .eq('id', videoId)
      .maybeSingle();

    if (!videoData) {
      setAccessError('الفيديو ده مش موجود أو اتشال.');
      setLoading(false);
      return;
    }
    setVideo(videoData);

    // نقرا حالة الإكمال الحالية الأول، عشان الصفحة ماتدوسش على تقدّم
    // اتسجّل قبل كده من التطبيق أو من جهاز تاني
    const { data: progress } = await supabase
      .from('watch_progress')
      .select('is_completed')
      .eq('video_id', videoId)
      .eq('user_id', session?.user.id)
      .maybeSingle();
    if (progress?.is_completed) setIsCompleted(true);

    try {
      const { data, error } = await supabase.functions.invoke('get-video-url', { body: { videoId } });
      if (error || !data?.url) {
        setAccessError(data?.error || 'محتاج اشتراك مفعّل لمشاهدة الفيديو ده');
      } else {
        setSecureUrl(data.url);
        // فتح الفيديو نفسه بيتسجّل كنشاط لعدّاد الأيام المتتالية
        supabase.rpc('record_activity').then(() => {}, () => {});
      }
    } catch (err) {
      console.error('[Video] خطأ في جلب رابط الفيديو الآمن:', err);
      setAccessError('حصل خطأ في الاتصال، حاول تاني');
    }
    setLoading(false);
  }, [videoId, session]);

  useEffect(() => {
    load();
  }, [load]);

  async function markAsCompleted() {
    if (!session || !videoId || isCompleted) return;
    setSavingComplete(true);
    const { error } = await supabase.from('watch_progress').upsert(
      {
        user_id: session.user.id,
        video_id: videoId,
        is_completed: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,video_id' }
    );
    setSavingComplete(false);
    if (error) {
      toast('مش قادرين نحفظ دلوقتي، حاول تاني', 'error');
      return;
    }
    setIsCompleted(true);
    supabase.rpc('record_activity').then(() => {}, () => {});
    toast('تم تسجيل الفيديو كمكتمل ✓', 'success');
  }

  async function openPdf() {
    if (!video?.pdf_url) return;
    setPdfLoading(true);
    try {
      const marker = '/lecture-pdfs/';
      const idx = video.pdf_url.indexOf(marker);
      if (idx === -1) {
        window.open(video.pdf_url, '_blank', 'noopener,noreferrer');
        setPdfLoading(false);
        return;
      }
      const path = decodeURIComponent(video.pdf_url.slice(idx + marker.length));
      const { data, error } = await supabase.storage.from('lecture-pdfs').createSignedUrl(path, 300);
      setPdfLoading(false);
      if (error || !data?.signedUrl) {
        toast('مش قادرين نفتح الملف دلوقتي، حاول تاني', 'error');
        return;
      }
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('[Video] خطأ في فتح ملف PDF:', err);
      setPdfLoading(false);
      toast('مش قادرين نفتح الملف دلوقتي', 'error');
    }
  }

  if (loading) {
    return (
      <div className="page no-nav">
        <div className="header-row">
          <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
          <div className="header-title">جاري التحميل...</div>
          <span style={{ width: 26 }} />
        </div>
        <div className="spinner" />
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="page no-nav">
        <div className="header-row">
          <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
          <div className="header-title">المحتوى مقفول</div>
          <span style={{ width: 26 }} />
        </div>
        <div style={{ textAlign: 'center', marginTop: 40 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔒</div>
          <div style={{ color: colors.textDim, lineHeight: 1.8, marginBottom: 24 }}>{accessError}</div>
          <button className="btn-primary" onClick={() => navigate('/subscribe')}>اشترك دلوقتي</button>
          <button className="link-center" onClick={() => navigate(-1)}>رجوع</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page no-nav" style={{ padding: 0, paddingTop: 0 }}>
      <div className="header-row" style={{ padding: 16, paddingTop: 40, marginBottom: 0 }}>
        <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
        <div className="header-title">{video?.title}</div>
        <span style={{ width: 26 }} />
      </div>

      <div
        className="video-protected"
        style={{ width: '100%', aspectRatio: '16/9', background: '#000', position: 'relative' }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {secureUrl && (
          <>
            <iframe
              src={secureUrl}
              style={{ width: '100%', height: '100%', border: 'none' }}
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
              allowFullScreen
              title={video?.title || 'فيديو'}
            />
            {/* علامة مائية بإيميل المستخدم — رادع لتسجيل الشاشة وإعادة النشر */}
            <div className="video-watermark" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i}>{session?.user.email}</span>
              ))}
            </div>
          </>
        )}
      </div>

      <div style={{ padding: 16 }}>
        <div style={{ color: colors.textFaint, fontSize: 12, textAlign: 'center', marginBottom: 14, lineHeight: 1.7 }}>
          تحكّم في السرعة والتقديم وملء الشاشة من أزرار المشغّل نفسه
        </div>

        {video?.pdf_url && (
          <button
            style={{
              display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: colors.part2Dim,
              border: `1px solid ${colors.part2}`, borderRadius: 12, padding: 14, marginBottom: 12,
            }}
            onClick={openPdf}
            disabled={pdfLoading}
          >
            <span>📄</span>
            <span style={{ color: colors.part2, fontWeight: 600, fontSize: 14, flex: 1, textAlign: 'right' }}>
              {pdfLoading ? 'جاري الفتح...' : video.pdf_name ? `فتح: ${video.pdf_name}` : 'فتح ملف الشرح PDF'}
            </span>
          </button>
        )}

        <button
          className="btn-primary"
          style={{ background: isCompleted ? colors.surface2 : colors.success, color: isCompleted ? colors.textDim : colors.bg }}
          onClick={markAsCompleted}
          disabled={isCompleted || savingComplete}
        >
          {isCompleted ? 'تم إكمال الفيديو ✓' : savingComplete ? 'جاري الحفظ...' : 'علّم كمكتمل'}
        </button>
      </div>
    </div>
  );
}
