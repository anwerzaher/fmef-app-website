import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import { UIProvider } from './components/UIProvider';

import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import PartsPage from './pages/PartsPage';
import BranchesPage from './pages/BranchesPage';
import BranchDetailPage from './pages/BranchDetailPage';
import VideoPlayerPage from './pages/VideoPlayerPage';
import QuizPage from './pages/QuizPage';
import WrongAnswersPage from './pages/WrongAnswersPage';
import SubscribePage from './pages/SubscribePage';
import ComplaintsPage from './pages/ComplaintsPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <UIProvider>
            <div className="app-shell">
              <Routes>
                <Route path="/login" element={<ProtectedRoute requireAuth={false}><LoginPage /></ProtectedRoute>} />
                <Route path="/signup" element={<ProtectedRoute requireAuth={false}><SignupPage /></ProtectedRoute>} />
                <Route path="/forgot-password" element={<ProtectedRoute requireAuth={false}><ForgotPasswordPage /></ProtectedRoute>} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route path="/" element={<ProtectedRoute><PartsPage /></ProtectedRoute>} />
                <Route path="/branches/:part" element={<ProtectedRoute><BranchesPage /></ProtectedRoute>} />
                <Route path="/branch/:branchId" element={<ProtectedRoute><BranchDetailPage /></ProtectedRoute>} />
                <Route path="/video/:videoId" element={<ProtectedRoute><VideoPlayerPage /></ProtectedRoute>} />
                <Route path="/quiz/:mode/:branchId" element={<ProtectedRoute><QuizPage /></ProtectedRoute>} />
                <Route path="/quiz/:mode" element={<ProtectedRoute><QuizPage /></ProtectedRoute>} />
                <Route path="/wrong-answers" element={<ProtectedRoute><WrongAnswersPage /></ProtectedRoute>} />
                <Route path="/subscribe" element={<ProtectedRoute><SubscribePage /></ProtectedRoute>} />
                <Route path="/complaints" element={<ProtectedRoute><ComplaintsPage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

                {/* أي رابط غلط بيرجع للرئيسية بدل صفحة بيضا فاضية */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </UIProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
