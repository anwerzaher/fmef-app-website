import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

// requireAuth=true  → الصفحة محتاجة تسجيل دخول
// requireAuth=false → صفحة دخول/تسجيل، ولو المستخدم داخل بالفعل
//                     نوديه للرئيسية بدل ما يشوف شاشة دخول تانية
export default function ProtectedRoute({
  children,
  requireAuth = true,
}: {
  children: React.ReactNode;
  requireAuth?: boolean;
}) {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="center-page">
        <div className="spinner" />
      </div>
    );
  }

  if (requireAuth && !session) return <Navigate to="/login" replace />;
  if (!requireAuth && session) return <Navigate to="/" replace />;

  return <>{children}</>;
}
