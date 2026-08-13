import React, { createContext, useCallback, useContext, useState } from 'react';
import { colors } from '../lib/theme';

// بديل نظيف لـ alert() و confirm() بتوع المتصفح. صناديق المتصفح
// شكلها بيختلف من جهاز لجهاز، بتظهر بالإنجليزي أحيانًا، وبتوقف
// الصفحة بالكامل — فعملنا نسخة عربية متناسقة مع تصميم الموقع
type Confirm = { message: string; title?: string; confirmText?: string; resolve: (v: boolean) => void };

type UIContextType = {
  toast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  confirm: (message: string, opts?: { title?: string; confirmText?: string }) => Promise<boolean>;
};

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: string }[]>([]);
  const [confirmState, setConfirmState] = useState<Confirm | null>(null);

  const toast = useCallback((message: string, kind: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const confirm = useCallback((message: string, opts?: { title?: string; confirmText?: string }) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ message, title: opts?.title, confirmText: opts?.confirmText, resolve });
    });
  }, []);

  function closeConfirm(value: boolean) {
    confirmState?.resolve(value);
    setConfirmState(null);
  }

  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}

      <div style={{ position: 'fixed', bottom: 90, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, zIndex: 200, pointerEvents: 'none', padding: '0 16px' }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            style={{
              background: t.kind === 'error' ? '#7F1D1D' : t.kind === 'success' ? '#14532D' : colors.surface,
              border: `1px solid ${t.kind === 'error' ? colors.danger : t.kind === 'success' ? colors.success : colors.border}`,
              color: colors.text,
              borderRadius: 12,
              padding: '12px 18px',
              fontSize: 14,
              maxWidth: 420,
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
              animation: 'toastIn 0.2s ease-out',
            }}
          >
            {t.message}
          </div>
        ))}
      </div>

      {confirmState && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 300 }}>
          <div style={{ background: colors.surface, borderRadius: 16, padding: 22, border: `1px solid ${colors.border}`, width: '100%', maxWidth: 380 }}>
            {confirmState.title && (
              <div style={{ fontWeight: 800, fontSize: 17, textAlign: 'center', marginBottom: 10 }}>{confirmState.title}</div>
            )}
            <div style={{ color: colors.textDim, fontSize: 14, textAlign: 'center', lineHeight: 1.8, marginBottom: 20 }}>{confirmState.message}</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => closeConfirm(false)}>إلغاء</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={() => closeConfirm(true)}>{confirmState.confirmText || 'تأكيد'}</button>
            </div>
          </div>
        </div>
      )}
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used within UIProvider');
  return ctx;
}
