import React, { useEffect, useState } from 'react';
import { colors } from '../lib/theme';
import { supabase } from '../lib/supabase';
import BottomNav from '../components/BottomNav';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotifications();
  }, []);

  async function loadNotifications() {
    const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) console.error('[Notifications] خطأ:', error);
    setNotifications(data || []);
    setLoading(false);
  }

  function timeAgo(dateStr: string) {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    if (hours < 1) return 'دلوقتي';
    if (hours < 24) return `من ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    return `من ${days} يوم`;
  }

  return (
    <div className="page">
      <div className="header-row">
        <span style={{ width: 26 }} />
        <div className="header-title">الإشعارات</div>
        <span style={{ width: 26 }} />
      </div>

      {loading ? (
        <div className="spinner" />
      ) : notifications.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 80, gap: 10 }}>
          <span style={{ fontSize: 34 }}>🔔</span>
          <span style={{ color: colors.textFaint }}>مفيش إشعارات لسه</span>
        </div>
      ) : (
        notifications.map((item) => (
          <div key={item.id} className="card" style={{ display: 'flex', gap: 12, background: colors.surface }}>
            <div style={{ width: 36, height: 36, borderRadius: 18, background: colors.part2Dim, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              🔔
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ color: colors.text, fontSize: 14, fontWeight: 700, textAlign: 'right', marginBottom: 4 }}>{item.title}</div>
              <div style={{ color: colors.textDim, fontSize: 13, textAlign: 'right', lineHeight: 1.6, marginBottom: 6 }}>{item.body}</div>
              <div style={{ color: colors.textFaint, fontSize: 11, textAlign: 'left' }}>{timeAgo(item.created_at)}</div>
            </div>
          </div>
        ))
      )}

      <BottomNav />
    </div>
  );
}
