import { useEffect, useState, useCallback } from 'react';
import CalendarView from '../components/history/CalendarView';

/* ── helpers ── */
const METHOD_LABELS: Record<string, string> = {
  meihua: '梅花易数',
  liuyao: '六爻纳甲',
  lingqian: '灵签占辞',
  bazi: '八字简批',
  ziwei: '紫微斗数',
};

function safeArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function pickDisplayName(hex: any, method: string): string {
  if (!hex) return '占卜记录';
  const gua = hex.ben_gua;
  if (gua?.name) return gua.name;
  if (hex.gua_name) return hex.gua_name;
  if (hex.bazi_info?.ri_zhu) return hex.bazi_info.ri_zhu;
  if (hex.ziwei_info?.ming_gong) {
    const mg = hex.ziwei_info.ming_gong;
    return `${mg.tg || ''}${mg.dz || ''}坐命`;
  }
  return '占卜记录';
}

function countDong(hex: any): number {
  const gua = hex?.ben_gua;
  const lines = gua?.yao_lines ?? gua?.lines;
  if (Array.isArray(lines)) return lines.filter((l: any) => l?.is_dong).length;
  if (Array.isArray(hex?.dong_yao)) return hex.dong_yao.length;
  if (Array.isArray(hex?.moving_lines)) return hex.moving_lines.length;
  return 0;
}

function pickSymbol(hex: any): string {
  const gua = hex?.ben_gua;
  if (!gua) return '';
  if (gua.symbol) return gua.symbol;
  const ss = gua.shang_gua?.symbol || '';
  const xs = gua.xia_gua?.symbol || '';
  if (ss || xs) return `${ss}${xs}`.trim();
  return '';
}

function pickDongLabels(hex: any): string[] {
  const gua = hex?.ben_gua;
  const lines = gua?.yao_lines ?? gua?.lines;
  if (Array.isArray(lines)) {
    return lines.filter((l: any) => l?.is_dong).map((l: any) => l?.label ?? '').filter(Boolean);
  }
  const dong = hex?.dong_yao ?? hex?.moving_lines;
  if (Array.isArray(dong)) {
    const labels = ['初', '二', '三', '四', '五', '上'];
    return dong.map((n: number) => labels[n - 1] ?? String(n));
  }
  return [];
}

import { API_BASE, authHeaders, getCurrentUserId } from '../services/api';

type Tab = 'calendar' | 'archive';

export default function History() {
  const [tab, setTab] = useState<Tab>('calendar');
  const [archiveSessions, setArchiveSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState('');

  const fetchArchive = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const userId = encodeURIComponent(getCurrentUserId());
      const r = await fetch(`${API_BASE}/history/sessions?method=bazi&user_id=${userId}`, { headers: authHeaders() });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const baziData = await r.json();
      const r2 = await fetch(`${API_BASE}/history/sessions?method=ziwei&user_id=${userId}`, { headers: authHeaders() });
      const ziweiData = r2.ok ? await r2.json() : [];
      // 合并，按时间倒序
      const all = [...safeArray(baziData), ...safeArray(ziweiData)]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setArchiveSessions(all);
    } catch (e) {
      console.error('[History] fetch error:', e);
      setError('无法加载记录');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (tab === 'archive') fetchArchive();
  }, [tab, fetchArchive]);

  return (
    <div className="p-6">
      <h2 className="text-2xl gold-text font-bold mb-1">卜测记录</h2>
      <p className="text-paper/40 text-sm mb-4">
        {tab === 'calendar' ? '以日历形式查看每日占卜' : '八字紫微等长期命盘'}
      </p>

      {/* Tab 切换 */}
      <div className="flex gap-1 mb-6 bg-ink-bg/50 rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab('calendar')}
          className={`px-4 py-1.5 rounded-md text-sm transition-colors ${
            tab === 'calendar'
              ? 'bg-gold/15 text-gold'
              : 'text-paper/40 hover:text-paper/70'
          }`}
        >
          📅 卜测日历
        </button>
        <button
          onClick={() => setTab('archive')}
          className={`px-4 py-1.5 rounded-md text-sm transition-colors ${
            tab === 'archive'
              ? 'bg-gold/15 text-gold'
              : 'text-paper/40 hover:text-paper/70'
          }`}
        >
          📋 命盘档案
        </button>
      </div>

      {/* Tab 内容 */}
      {tab === 'calendar' ? (
        <CalendarView />
      ) : loading ? (
        <div className="text-center py-20">
          <div className="dots mx-auto mb-4" style={{ display: 'inline-flex', gap: 6 }}>
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-gold"
                style={{ animation: 'pulse 1.4s infinite ease-in-out', animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
          <p className="text-paper/40">加载中...</p>
        </div>
      ) : error ? (
        <div className="text-center py-20 text-paper/40">{error}</div>
      ) : archiveSessions.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-5xl mb-4">📜</p>
          <p className="text-paper/40">还没有命盘记录</p>
          <p className="text-paper/20 text-sm mt-2">完成八字或紫微排盘后，记录会出现在这里</p>
        </div>
      ) : (
        <div className="space-y-3">
          {archiveSessions.map((s) => {
            const hex = s.hexagram;
            const displayName = pickDisplayName(hex, s.method);
            const methodLabel = METHOD_LABELS[s.method] || '';
            const dongCount = countDong(hex);
            const dongLabels = pickDongLabels(hex);
            const symbol = pickSymbol(hex);
            const isOpen = expanded === s.id;

            return (
              <div key={s.id} className="card border-ink-border hover:border-gold/30 transition-colors">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : s.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{s.method === 'ziwei' ? '🌟' : '🌀'}</span>
                      <div>
                        <p className="text-paper font-medium">
                          {displayName}
                          {methodLabel && (
                            <span className="text-paper/30 text-xs ml-2">· {methodLabel}</span>
                          )}
                        </p>
                        <p className="text-paper/30 text-xs">
                          {s.created_at
                            ? new Date(s.created_at).toLocaleString('zh-CN')
                            : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-paper/30 text-xs">
                      {isOpen ? '收起 ▲' : '展开 ▼'}
                    </span>
                  </div>
                </button>
                {isOpen && (
                  <div className="mt-3 pt-3 border-t border-ink-border">
                    {s.question && (
                      <div className="mb-3">
                        <span className="text-paper/30 text-xs">所问之事</span>
                        <p className="text-paper/70 text-sm mt-1">{s.question}</p>
                      </div>
                    )}
                    <div>
                      <span className="text-paper/30 text-xs">命盘</span>
                      <div className="mt-1 text-sm text-paper/60 space-y-1">
                        {symbol ? (
                          <p>本卦：{symbol} {displayName}</p>
                        ) : (
                          <p>{displayName}</p>
                        )}
                        {dongCount > 0 && (
                          <p>动爻：{dongLabels.join('、')}爻</p>
                        )}
                        {hex?.summary && (
                          <p className="text-paper/40 text-xs mt-1">{hex.summary}</p>
                        )}
                        {hex?.bazi_info && (
                          <div className="text-paper/50 text-xs space-y-0.5">
                            <p>日主：{hex.bazi_info.ri_zhu}</p>
                            {hex.bazi_info.dayun && (
                              <p>大运：{hex.bazi_info.dayun.slice(0, 3).map((d: any) => d.label || d).join(' → ')}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
