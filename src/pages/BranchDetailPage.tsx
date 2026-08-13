import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../components/UIProvider';
import { colors } from '../lib/theme';

export default function BranchDetailPage() {
  const { branchId } = useParams();
  const { session, part1, part2 } = useAuth();
  const { confirm } = useUI();
  const navigate = useNavigate();

  const [branch, setBranch] = useState<any>(null);
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // بنجيب بيانات الفرع (الاسم والجزء ومجاني ولا لأ) من قاعدة البيانات
  // مباشرةً بدل ما نعتمد على بيانات مؤقتة جاية من الصفحة السابقة —
  // البيانات المؤقتة دي بتضيع لو المستخدم عمل تحديث للصفحة أو فتح
  // الرابط مباشرةً، وساعتها كان التحقق من الاشتراك هيتم على الجزء
  // الغلط ويفتح محتوى مدفوع بالخطأ
  const loadData = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);

    const { data: branchData, error: branchError } = await supabase
      .from('branches')
      .select('id, name, part, is_free')
      .eq('id', branchId)
      .maybeSingle();

    if (branchError || !branchData) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setBranch(branchData);

    const { data: videosData } = await supabase
      .from('videos_public')
      .select('*')
      .eq('branch_id', branchId)
      .order('order_index');

    if (!videosData) {
      setVideos([]);
      setLoading(false);
      return;
    }

    const { data: progressData } = videosData.length
      ? await supabase
          .from('watch_progress')
          .select('video_id, is_completed, last_position_seconds')
          .eq('user_id', session?.user.id)
          .in('video_id', videosData.map((v: any) => v.id))
      : { data: [] as any[] };

    const merged = videosData.map((v: any) => {
      const progress = progressData?.find((p: any) => p.video_id === v.id);
      return {
        ...v,
        is_completed: progress?.is_completed || false,
        last_position_seconds: progress?.last_position_seconds || 0,
      };
    });
    setVideos(merged);
    setLoading(false);
  }, [branchId, session]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const part = branch?.part === 2 ? 2 : 1;
  const hasVideoAccess = !!branch && (branch.is_free || (part === 1 ? part1.active : part2.active));

  function formatDuration(seconds: number) {
    const m = Math.floor((seconds || 0) / 60);
    return `${m} دقيقة`;
  }

  async function openVideo(item: any) {
    if (!hasVideoAccess || !item.bunny_video_id) {
      const ok = await confirm(
        'فيديوهات الشرح متاحة بس للمشتركين. تقدر تذاكر بنك الأسئلة مجانًا، أو تشترك دلوقتي وتفتح كل الفيديوهات.',
        { title: 'محتاج اشتراك مفعّل', confirmText: 'اشترك دلوقتي' }
      );
      if (ok) navigate('/subscribe', { state: { part } });
      return;
    }
    navigate(`/video/${item.id}`);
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

  if (notFound) {
    return (
      <div className="page no-nav">
        <div className="header-row">
          <button className="icon-btn" onClick={() => navigate('/')}>›</button>
          <div className="header-title">الفرع مش موجود</div>
          <span style={{ width: 26 }} />
        </div>
        <div style={{ color: colors.textDim, textAlign: 'center', marginTop: 40 }}>
          الفرع ده مش موجود أو اتشال. ارجع للرئيسية واختار فرع تاني.
        </div>
      </div>
    );
  }

  return (
    <div className="page no-nav">
      <div className="header-row">
        <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
        <div className="header-title">{branch.name}</div>
        <span style={{ width: 26 }} />
      </div>

      {!hasVideoAccess && (
        <button
          style={{
            display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(224,166,61,0.1)', width: '100%',
            borderRadius: 10, padding: 12, border: `1px solid ${colors.part1}`, marginBottom: 12,
          }}
          onClick={() => navigate('/subscribe', { state: { part } })}
        >
          <span>🔒</span>
          <span style={{ color: colors.part1, fontSize: 12, fontWeight: 700, flex: 1, textAlign: 'right' }}>
            الفيديوهات مقفولة — اضغط للاشتراك وفتحها
          </span>
        </button>
      )}

      <button
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: colors.part1,
          width: '100%', borderRadius: 12, padding: 14, marginBottom: 16,
        }}
        onClick={() => navigate(`/quiz/practice/${branchId}`)}
      >
        <span>❓</span>
        <span style={{ color: '#1B2A3D', fontWeight: 700, fontSize: 15 }}>ابدأ اختبار الفرع (MCQ)</span>
      </button>

      {videos.length === 0 && (
        <div style={{ color: colors.textDim, textAlign: 'center', marginTop: 40 }}>
          لسه مفيش فيديوهات مضافة في الفرع ده — تقدر تبدأ باختبار الأسئلة فوق.
        </div>
      )}

      {videos.map((item, index) => (
        <button
          key={item.id}
          className="card"
          style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'right', background: colors.surface }}
          onClick={() => openVideo(item)}
        >
          <span style={{ fontSize: 22, flexShrink: 0 }}>
            {!hasVideoAccess ? '🔒' : item.is_completed ? '✅' : item.last_position_seconds > 0 ? '▶️' : '⭕'}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: colors.text, fontSize: 15, fontWeight: 600 }}>{index + 1}. {item.title}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <span style={{ color: colors.textDim, fontSize: 12 }}>{formatDuration(item.duration_seconds)}</span>
              {item.pdf_url && <span className="badge" style={{ background: 'rgba(79,203,184,0.12)', color: colors.part2 }}>📄 PDF</span>}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
