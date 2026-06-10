import { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const NAV_ITEMS = [
  { path: '/', label: '🏮 首页', icon: '🏮' },
  { path: '/divination', label: '🔮 占卜', icon: '🔮' },
  { path: '/history', label: '📜 历史', icon: '📜' },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen ink-bg-animated flex flex-col">
      {/* Header */}
      <header className="h-14 flex items-center justify-between px-6 border-b border-ink-border bg-ink-bg/50 backdrop-blur-sm">
        <h1
          className="text-xl gold-text font-bold cursor-pointer"
          onClick={() => navigate('/')}
        >
          玄 鉴
        </h1>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>

      {/* Bottom Nav */}
      <nav className="h-16 flex items-center justify-around border-t border-ink-border bg-ink-bg/80 backdrop-blur-sm">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`flex flex-col items-center gap-1 px-4 py-2 transition-colors ${
              location.pathname === item.path
                ? 'text-gold'
                : 'text-paper/40 hover:text-paper/70'
            }`}
          >
            <span className="text-lg">{item.icon}</span>
            <span className="text-xs">{item.label.replace(/[🏮🔮📜]\s?/, '')}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
