import React from 'react';

type State = { hasError: boolean };

// أي خطأ برمجي غير متوقع في أي صفحة كان هيسيب المستخدم قدام شاشة
// بيضا فاضية من غير أي تفسير. الحاجز ده بيمسك الخطأ ويعرض رسالة
// مفهومة مع زرار إعادة تحميل، بدل ما التطبيق يموت
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, info: any) {
    console.error('[ErrorBoundary] خطأ غير متوقع:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="center-page" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
          <div className="title">حصل خطأ غير متوقع</div>
          <div className="subtitle">
            حاول تحدّث الصفحة. لو المشكلة اتكررت، ابعتلنا من صفحة "الشكاوى والدعم" ووصفلنا إيه اللي كنت بتعمله بالظبط.
          </div>
          <button className="btn-primary" onClick={() => window.location.assign('/')}>
            تحديث والرجوع للرئيسية
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
