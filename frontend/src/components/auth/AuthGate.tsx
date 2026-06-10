import { ReactNode, useEffect, useState } from 'react';
import {
  type AuthUser,
  getAuthState,
  getMe,
  login,
  register,
  saveApiConfig,
  setAuthState,
} from '../../services/api';

interface Props {
  children: ReactNode;
}

export default function AuthGate({ children }: Props) {
  const [user, setUser] = useState<AuthUser | null>(() => getAuthState().user);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    getMe()
      .then((me) => {
        if (!alive) return;
        if (me) {
          const token = getAuthState().token;
          setAuthState(token, me);
          setUser(me);
        } else {
          setAuthState(null, null);
          setUser(null);
        }
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen ink-bg-animated flex items-center justify-center text-paper/40">
        穷观阵启封中...
      </div>
    );
  }

  if (!user) {
    return <AuthPanel onAuthed={setUser} />;
  }

  if (!user.api_configured) {
    return <ApiConfigPanel user={user} onSaved={setUser} />;
  }

  return <>{children}</>;
}

function AuthPanel({ onAuthed }: { onAuthed: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!username.trim() || !password) {
      setError('请输入用户名和密码');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = mode === 'login'
        ? await login(username.trim(), password)
        : await register(username.trim(), password);
      if (!data.ok) {
        setError(data.error || '操作失败');
        return;
      }
      setAuthState(data.token, data.user);
      onAuthed(data.user);
    } catch (e: any) {
      setError(e?.message || '无法连接后端');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen ink-bg-animated flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-gold/25 bg-[#0a0a1a]/95 p-6 shadow-2xl shadow-gold/5">
        <h1 className="text-2xl gold-text font-bold text-center mb-1">玄 鉴</h1>
        <p className="text-paper/35 text-xs text-center mb-6">
          本地账户用于隔离档案、占卜记录和 API 配置
        </p>

        <div className="grid grid-cols-2 gap-1 bg-black/20 rounded-lg p-1 mb-4">
          {[
            ['login', '登录'],
            ['register', '创建账户'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => { setMode(key as any); setError(''); }}
              className={`rounded-md py-2 text-sm transition-colors ${
                mode === key ? 'bg-gold/15 text-gold' : 'text-paper/40 hover:text-paper/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="用户名"
            className="w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper focus:outline-none focus:border-gold/40"
          />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            placeholder="密码"
            className="w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper focus:outline-none focus:border-gold/40"
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </div>

        {error && <p className="text-red-300 text-xs mt-3">{error}</p>}

        <button onClick={submit} disabled={busy} className="btn-primary w-full py-2.5 text-sm mt-5 disabled:opacity-50">
          {busy ? '处理中...' : mode === 'login' ? '进入穷观阵' : '创建并进入'}
        </button>
      </div>
    </div>
  );
}

function ApiConfigPanel({ user, onSaved }: { user: AuthUser; onSaved: (user: AuthUser) => void }) {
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
      const token = getAuthState().token;
      setAuthState(token, data.user);
      onSaved(data.user);
    } catch (e: any) {
      setError(e?.message || '无法保存 API 配置');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen ink-bg-animated flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-gold/25 bg-[#0a0a1a]/95 p-6 shadow-2xl shadow-gold/5">
        <h1 className="text-xl gold-text font-bold mb-1">配置本地 API</h1>
        <p className="text-paper/35 text-xs mb-5">
          {user.username}，你的 API key 只会保存在本机 SQLite 数据库中，并按账户隔离。
        </p>

        <div className="space-y-3">
          <label className="block">
            <span className="text-paper/45 text-xs">Base URL</span>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="mt-1 w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper focus:outline-none focus:border-gold/40"
            />
          </label>
          <label className="block">
            <span className="text-paper/45 text-xs">模型</span>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="mt-1 w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper focus:outline-none focus:border-gold/40"
            />
          </label>
          <label className="block">
            <span className="text-paper/45 text-xs">API Key</span>
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              type="password"
              placeholder="sk-..."
              className="mt-1 w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper focus:outline-none focus:border-gold/40"
            />
          </label>
        </div>

        {error && <p className="text-red-300 text-xs mt-3">{error}</p>}

        <button onClick={submit} disabled={busy || !apiKey.trim()} className="btn-primary w-full py-2.5 text-sm mt-5 disabled:opacity-50">
          {busy ? '保存中...' : '保存配置'}
        </button>
      </div>
    </div>
  );
}
