import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { colors, partColor, partLabel } from '../lib/theme';

export default function BranchesPage() {
  const { part: partParam } = useParams();
  const part = (Number(partParam) === 2 ? 2 : 1) as 1 | 2;
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadBranches = useCallback(async () => {
    setLoading(true);
    const { data: branchesData } = await supabase.from('branches').select('*').eq('part', part).order('order_index');

    if (!branchesData || branchesData.length === 0) {
      setBranches([]);
      setLoading(false);
      return;
    }

    const branchIds = branchesData.map((b) => b.id);
    const { data: allVideos } = await supabase.from('videos_public').select('id, branch_id').in('branch_id', branchIds);
    const videoIds = (allVideos || []).map((v) => v.id);

    const { data: allProgress } = videoIds.length
      ? await supabase.from('watch_progress').select('video_id').in('video_id', videoIds).eq('is_completed', true)
      : { data: [] as any[] };

    const completedVideoIds = new Set((allProgress || []).map((p: any) => p.video_id));

    setBranches(
      branchesData.map((branch) => {
        const branchVideos = (allVideos || []).filter((v) => v.branch_id === branch.id);
        const totalVideos = branchVideos.length;
        const completedCount = branchVideos.filter((v) => completedVideoIds.has(v.id)).length;
        return { ...branch, progress: totalVideos > 0 ? completedCount / totalVideos : 0, totalVideos };
      })
    );
    setLoading(false);
  }, [part]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const accent = partColor(part);

  return (
    <div className="page no-nav">
      <div className="header-row">
        <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <div style={{ color: accent, fontSize: 11, fontWeight: 500 }}>{partLabel(part)}</div>
          <div style={{ color: colors.text, fontSize: 18, fontWeight: 700, marginTop: 2 }}>فروع المذاكرة</div>
        </div>
        <span style={{ width: 26 }} />
      </div>

      {loading ? (
        <div className="spinner" />
      ) : branches.length === 0 ? (
        <div style={{ color: colors.textDim, textAlign: 'center', marginTop: 60, lineHeight: 1.8 }}>
          لسه مفيش فروع مضافة في {partLabel(part)}
        </div>
      ) : (
        branches.map((item) => (
          <button
            key={item.id}
            className="card"
            style={{ width: '100%', textAlign: 'right', borderRight: `4px solid ${accent}`, background: colors.surface }}
            onClick={() => navigate(`/branch/${item.id}`)}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ color: colors.text, fontSize: 16, fontWeight: 600 }}>{item.name}</span>
                  {item.is_free && (
                    <span className="badge" style={{ background: colors.success + '22', color: colors.success }}>مجاني</span>
                  )}
                  {item.exam_weight_percent != null && (
                    <span className="badge" style={{ background: accent + '22', color: accent }}>
                      {item.exam_weight_percent}% من الامتحان
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, height: 6, background: colors.surface2, borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ width: `${item.progress * 100}%`, height: '100%', background: accent }} />
                  </div>
                  <span style={{ color: colors.textDim, fontSize: 12, minWidth: 34, textAlign: 'left' }}>
                    {Math.round(item.progress * 100)}%
                  </span>
                </div>
              </div>
              <span style={{ color: colors.textFaint, flexShrink: 0 }}>‹</span>
            </div>
          </button>
        ))
      )}
    </div>
  );
}
