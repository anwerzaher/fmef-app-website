import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const items = [
  { path: '/', icon: '🏠', label: 'الرئيسية' },
  { path: '/notifications', icon: '🔔', label: 'الإشعارات' },
  { path: '/complaints', icon: '💬', label: 'الدعم' },
  { path: '/profile', icon: '👤', label: 'حسابي' },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav className="bottom-nav">
      {items.map((item) => (
        <button
          key={item.path}
          className={'bottom-nav-item' + (location.pathname === item.path ? ' active' : '')}
          onClick={() => navigate(item.path)}
        >
          <span className="bottom-nav-icon">{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
