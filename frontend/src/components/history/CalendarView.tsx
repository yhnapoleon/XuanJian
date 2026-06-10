/**
 * 卜测日历组件 —— 农历/公历双历对照，点日期查看当日卜测记录
 */
import { useState, useEffect, useCallback } from 'react';

interface CalendarDay {
  solar_day: number;
  lunar_day: string;
  lunar_month: number;
  is_today: boolean;
  is_other_month: boolean;
  has_records: boolean;
  date_str: string;
}

interface CalendarHeader {
  solar_year: number;
  solar_month: number;
  gan_zhi_year: string;
  sheng_xiao: string;
  lunar_month_start: number;
}

interface SessionRecord {
  id: string;
  method: string;
  question: string;
  hexagram: any;
  target_date: string;
  target_start: string | null;
  target_end: string | null;
  created_at: string;
}

const METHOD_LABELS: Record<string, string> = {
  meihua: '梅花易数',
  liuyao: '六爻纳甲',
  lingqian: '灵签占辞',
  bazi: '八字简批',
  ziwei: '紫微斗数',
};

import { API_BASE, authHeaders, getCurrentUserId } from '../../services/api';

function pickDisplayName(hex: any, method: string): string {
  if (!hex) return '占卜记录';
  const gua = hex.ben_gua;
  if (gua?.name) return gua.name;
  if (hex.gua_name) return hex.gua_name;
  return '占卜记录';
}

export default function CalendarView() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [header, setHeader] = useState<CalendarHeader | null>(null);
  const [weeks, setWeeks] = useState<CalendarDay[][]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dateRecords, setDateRecords] = useState<SessionRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const fetchCalendar = useCallback(async () => {
    try {
            const r = await fetch(`${API_BASE}/history/calendar?year=${year}&month=${month}&user_id=${encodeURIComponent(getCurrentUserId())}`, { headers: authHeaders() });
      const data = await r.json();
      setHeader(data.header || null);
      setWeeks(data.weeks || []);
    } catch (e) {
      console.error('[Calendar] fetch error:', e);
    }
  }, [year, month]);

  useEffect(() => { fetchCalendar(); }, [fetchCalendar]);

  const fetchDateRecords = async (dateStr: string) => {
    setSelectedDate(dateStr);
    setLoadingRecords(true);
    try {
            const r = await fetch(`${API_BASE}/history/by-date/${dateStr}?user_id=${encodeURIComponent(getCurrentUserId())}`, { headers: authHeaders() });
      const records = await r.json();
      setDateRecords(Array.isArray(records) ? records : []);
    } catch (e) {
      setDateRecords([]);
    }
    setLoadingRecords(false);
  };

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
    setSelectedDate(null);
  };
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
    setSelectedDate(null);
  };

  const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* 日历面板 */}
      <div className="flex-1">
        {/* 月份导航 */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={prevMonth} className="text-paper/50 hover:text-gold transition-colors text-lg px-2">
            ◀
          </button>
          <div className="text-center">
            <h3 className="text-xl gold-text font-bold">
              {header ? `${header.solar_year}年 ${header.solar_month}月` : `${year}年 ${month}月`}
            </h3>
            {header && (
              <p className="text-paper/30 text-xs mt-0.5">
                {header.gan_zhi_year} · 农历{header.lunar_month_start}月
              </p>
            )}
          </div>
          <button onClick={nextMonth} className="text-paper/50 hover:text-gold transition-colors text-lg px-2">
            ▶
          </button>
        </div>

        {/* 星期头 */}
        <div className="grid grid-cols-7 mb-2">
          {WEEK_HEADERS.map(w => (
            <div key={w} className="text-center text-paper/30 text-xs py-1">
              {w}
            </div>
          ))}
        </div>

        {/* 日历网格 */}
        <div className="grid grid-cols-7 gap-1">
          {weeks.flat().map((day, i) => {
            if (day.solar_day === 0) {
              return <div key={`empty-${i}`} className="aspect-square" />;
            }

            const isSelected = selectedDate === day.date_str;

            return (
              <button
                key={day.date_str}
                onClick={() => day.has_records && fetchDateRecords(day.date_str)}
                className={`
                  aspect-square flex flex-col items-center justify-center rounded-lg
                  transition-all duration-150 relative
                  ${day.is_today
                    ? 'border border-gold/50 bg-gold/5'
                    : 'border border-transparent'
                  }
                  ${isSelected
                    ? 'bg-gold/15 border-gold/40'
                    : day.has_records
                      ? 'hover:bg-gold/10 cursor-pointer'
                      : 'cursor-default'
                  }
                `}
              >
                {/* 公历日期 */}
                <span className={`
                  text-sm font-medium
                  ${isSelected ? 'text-gold' : day.is_today ? 'text-gold' : 'text-paper/70'}
                `}>
                  {day.solar_day}
                </span>

                {/* 农历日期 */}
                <span className="text-[10px] text-paper/30 mt-0.5 leading-none">
                  {day.lunar_day}
                </span>

                {/* 记录标记点 */}
                {day.has_records && (
                  <span className={`
                    absolute bottom-1 left-1/2 -translate-x-1/2
                    w-1.5 h-1.5 rounded-full
                    ${isSelected ? 'bg-gold' : 'bg-gold/50'}
                  `} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 侧栏：选中日期的记录 */}
      <div className="lg:w-80 shrink-0">
        {selectedDate && (
          <div className="card border-ink-border">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-paper font-medium text-sm">
                📅 {selectedDate}
              </h4>
              <button
                onClick={() => setSelectedDate(null)}
                className="text-paper/30 hover:text-paper/60 text-xs"
              >
                ✕
              </button>
            </div>

            {loadingRecords ? (
              <p className="text-paper/30 text-xs">加载中...</p>
            ) : dateRecords.length === 0 ? (
              <p className="text-paper/30 text-xs">该日期暂无记录</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {dateRecords.map(rec => {
                  const hex = rec.hexagram;
                  const displayName = pickDisplayName(hex, rec.method);
                  const methodLabel = METHOD_LABELS[rec.method] || rec.method;
                  return (
                    <div key={rec.id} className="p-2 rounded border border-ink-border hover:border-gold/20 transition-colors">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🔮</span>
                        <div>
                          <p className="text-paper/80 text-xs font-medium">
                            {displayName}
                            <span className="text-paper/20 ml-1">· {methodLabel}</span>
                          </p>
                          {rec.question && (
                            <p className="text-paper/40 text-[11px] mt-0.5">{rec.question}</p>
                          )}
                          <p className="text-paper/25 text-[10px] mt-1">
                            作用：{formatTarget(rec)}
                          </p>
                          <p className="text-paper/20 text-[10px]">
                            创建：{rec.created_at ? new Date(rec.created_at).toLocaleString('zh-CN') : '未记录'}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 无选中时显示提示 */}
        {!selectedDate && (
          <div className="text-center py-8 text-paper/20 text-xs">
            <p className="text-2xl mb-2">📅</p>
            <p>点击日历上有标记的日期</p>
            <p>查看当日卜测记录</p>
          </div>
        )}
      </div>
    </div>
  );
}

function formatTarget(rec: SessionRecord): string {
  if (rec.target_start && rec.target_end && rec.target_start !== rec.target_end) {
    return `${rec.target_start} 至 ${rec.target_end}`;
  }
  return rec.target_date || '未标注';
}
