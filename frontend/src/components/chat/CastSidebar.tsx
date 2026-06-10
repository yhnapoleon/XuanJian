import React, { useMemo, useState } from 'react';
import { useChatStore } from '../../stores/chatStore';
import CastResultCard from './CastResultCard';
import { API_BASE, authHeaders, getCurrentUserId } from '../../services/api';

export default function CastSidebar() {
  const { castHistory, sidebarOpen, setSidebarOpen, removeCastHistory } = useChatStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timeTab, setTimeTab] = useState<'nearby' | 'future' | 'past' | 'long' | 'all'>('nearby');
  const [methodTab, setMethodTab] = useState<string>('all');

  const handleDelete = async (cast: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (cast.dbId) {
      try {
        await fetch(`${API_BASE}/history/sessions/${cast.dbId}?user_id=${encodeURIComponent(getCurrentUserId())}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
      } catch {}
    }
    removeCastHistory(cast.id);
  };

  const methodTabs = useMemo(() => {
    const labels: Record<string, string> = {
      meihua: '梅花',
      liuyao: '六爻',
      lingqian: '灵签',
      bazi: '八字',
      ziwei: '紫微',
    };
    const methods = Array.from(new Set(castHistory.map(c => c.method))).filter(Boolean);
    return [{ key: 'all', label: '全部' }, ...methods.map(key => ({ key, label: labels[key] || key }))];
  }, [castHistory]);

  const filteredHistory = useMemo(() => {
    const today = startOfDay(new Date()).getTime();
    return castHistory.filter(cast => {
      if (methodTab !== 'all' && cast.method !== methodTab) return false;
      if (timeTab === 'all') return true;
      if (cast.method === 'bazi' || cast.method === 'ziwei') return timeTab === 'long';

      const start = parseDate(cast.targetStart || cast.targetDate);
      const end = parseDate(cast.targetEnd || cast.targetDate) || start;
      if (!start || !end) return timeTab === 'nearby';
      const startMs = startOfDay(start).getTime();
      const endMs = startOfDay(end).getTime();
      if (timeTab === 'future') return startMs > today;
      if (timeTab === 'past') return endMs < today;
      return startMs <= today + 3 * 86400000 && endMs >= today - 3 * 86400000;
    });
  }, [castHistory, methodTab, timeTab]);

  const groupedHistory = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: any[] }> = [
      { key: 'long', label: '长期命盘', items: [] },
      { key: 'nearby', label: '今日附近', items: [] },
      { key: 'future', label: '未来事项', items: [] },
      { key: 'past', label: '既往记录', items: [] },
    ];
    const today = startOfDay(new Date()).getTime();
    for (const cast of filteredHistory) {
      if (cast.method === 'bazi' || cast.method === 'ziwei') {
        groups[0].items.push(cast);
        continue;
      }
      const start = parseDate(cast.targetStart || cast.targetDate);
      const end = parseDate(cast.targetEnd || cast.targetDate) || start;
      if (!start || !end) {
        groups[1].items.push(cast);
        continue;
      }
      const startMs = startOfDay(start).getTime();
      const endMs = startOfDay(end).getTime();
      if (endMs < today) groups[3].items.push(cast);
      else if (startMs > today + 3 * 86400000) groups[2].items.push(cast);
      else groups[1].items.push(cast);
    }
    return groups.filter(group => group.items.length > 0);
  }, [filteredHistory]);

  return (
    <>
      {/* 遮罩 */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* 侧栏 */}
      <div className={`fixed top-0 right-0 h-full w-80 bg-[#0f0f2a] border-l border-ink-border z-50
        transition-transform duration-300 ease-out
        ${sidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-ink-border">
          <h3 className="text-gold font-bold text-sm">🧿 穷观阵 · 占卜记录</h3>
          <button
            onClick={() => { setSidebarOpen(false); setSelectedId(null); }}
            className="text-paper/30 hover:text-paper transition-colors text-lg"
          >
            ✕
          </button>
        </div>

        {castHistory.length > 0 && (
          <div className="px-3 py-3 border-b border-ink-border space-y-2">
            <div className="grid grid-cols-5 gap-1 rounded-lg bg-black/15 p-1">
              {[
                ['nearby', '附近'],
                ['future', '未来'],
                ['past', '过去'],
                ['long', '命盘'],
                ['all', '全部'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => { setTimeTab(key as any); setSelectedId(null); }}
                  className={`rounded-md py-1 text-[11px] transition-colors ${
                    timeTab === key ? 'bg-gold/15 text-gold' : 'text-paper/35 hover:text-paper/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex gap-1 overflow-x-auto pb-0.5">
              {methodTabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => { setMethodTab(tab.key); setSelectedId(null); }}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    methodTab === tab.key
                      ? 'border-gold/40 bg-gold/10 text-gold'
                      : 'border-ink-border text-paper/35 hover:text-paper/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 列表 */}
        <div className="overflow-y-auto h-[calc(100vh-52px)]">
          {castHistory.length === 0 ? (
            <div className="p-6 text-center text-paper/20 text-sm">
              <p className="text-3xl mb-2">🔮</p>
              <p>尚无占卜记录</p>
              <p className="text-xs mt-1">与爻光对话，触发占卜后自动收录</p>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="p-6 text-center text-paper/20 text-sm">
              <p>当前分类下暂无记录</p>
            </div>
          ) : (
            <div className="p-3 space-y-4">
              {groupedHistory.map(group => (
                <div key={group.key} className="space-y-2">
                  <p className="px-1 text-[11px] text-paper/30">{group.label}</p>
                  {group.items.map(cast => (
                    <button
                      key={cast.id}
                      onClick={() => setSelectedId(selectedId === cast.id ? null : cast.id)}
                      className={`w-full text-left p-3 rounded-xl transition-all ${
                        selectedId === cast.id
                          ? 'bg-gold/10 border border-gold/30'
                          : 'hover:bg-white/3 border border-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block text-paper text-sm font-medium truncate">
                            {cast.label}
                          </span>
                          <span className="block text-paper/25 text-[10px] mt-1">
                            作用：{formatTarget(cast)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-paper/20 text-[10px]">
                            {new Date(cast.timestamp).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                          </span>
                          <button
                            onClick={(e) => handleDelete(cast, e)}
                            className="text-red-400/20 hover:text-red-400 text-[10px] px-1"
                            title="删除此记录"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                      {selectedId === cast.id && (
                        <div className="mt-3">
                          <CastResultCard cast={cast} compact />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatTarget(cast: any): string {
  if (cast.method === 'bazi' || cast.method === 'ziwei') return '长期命盘';
  const start = cast.targetStart || cast.targetDate;
  const end = cast.targetEnd;
  if (start && end && start !== end) return `${start} 至 ${end}`;
  return start || '未标注';
}
