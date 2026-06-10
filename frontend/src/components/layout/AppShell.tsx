import { ReactNode, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getAuthState, logout, saveApiConfig, setAuthState } from '../../services/api';

const NAV_ITEMS = [
  { path: '/', label: '🏮 首页', icon: '🏮' },
  { path: '/divination', label: '🔮 占卜', icon: '🔮' },
  { path: '/history', label: '📜 历史', icon: '📜' },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(() => getAuthState().user);
  const [showApiConfig, setShowApiConfig] = useState(false);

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
        {user && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-paper/35 max-w-[120px] truncate">{user.username}</span>
            <button
              onClick={() => setShowApiConfig(true)}
              className="text-paper/35 hover:text-gold transition-colors"
            >
              API
            </button>
            <button
              onClick={async () => { await logout(); location.pathname !== '/' && navigate('/'); window.location.reload(); }}
              className="text-paper/35 hover:text-paper/70 transition-colors"
            >
              退出
            </button>
          </div>
        )}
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
      {showApiConfig && user && (
        <ApiConfigDialog
          user={user}
          onClose={() => setShowApiConfig(false)}
          onSaved={(next) => {
            setUser(next);
            setShowApiConfig(false);
          }}
        />
      )}
    </div>
  );
}

function ApiConfigDialog({ user, onClose, onSaved }: { user: any; onClose: () => void; onSaved: (user: any) => void }) {
  const [baseUrl, setBaseUrl] = useState(user.api_base_url || 'https://api.deepseek.com');
  const [model, setModel] = useState(user.api_model || 'deepseek-v4-pro');
  const [apiKey, setApiKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await saveApiConfig({ base_url: baseUrl, model, api_key: apiKey });
      if (!data.ok) {
        setError(data.error || '保存失败');
        return;
      }
      setAuthState(getAuthState().token, data.user);
      onSaved(data.user);
    } catch (e: any) {
      setError(e?.message || '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-2xl border border-gold/25 bg-[#0a0a1a] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-gold font-bold">API 配置</h3>
          <button onClick={onClose} className="text-paper/30 hover:text-paper">×</button>
        </div>
        <div className="space-y-3">
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper" />
          <input value={model} onChange={(e) => setModel(e.target.value)} className="w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper" />
          <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" placeholder="新的 API Key（留空会清空）" className="w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper" />
        </div>
        {error && <p className="text-red-300 text-xs mt-3">{error}</p>}
        <button onClick={submit} disabled={busy} className="btn-primary w-full py-2 text-sm mt-4 disabled:opacity-50">
          {busy ? '保存中...' : '保存'}
        </button>
      </div>
    </div>
  );
}
