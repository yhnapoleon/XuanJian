import { useState } from 'react';
import LocationPicker from './LocationPicker';

interface BaziInputProps {
  onSubmit: (q: string, params: Record<string, number>, extra?: Record<string, any>) => void;
  onBack: () => void;
}

const YEAR_RANGE = Array.from({ length: 80 }, (_, i) => 1950 + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAYS_31 = Array.from({ length: 31 }, (_, i) => i + 1);
const DAYS_30 = Array.from({ length: 30 }, (_, i) => i + 1);
const DAYS_29 = Array.from({ length: 29 }, (_, i) => i + 1);
const DAYS_28 = Array.from({ length: 28 }, (_, i) => i + 1);
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const GENDERS = ['男', '女'];

const SHENGXIAO_EMOJI: Record<number, string> = {
  0: '🐭', 1: '🐮', 2: '🐯', 3: '🐰', 4: '🐲', 5: '🐍',
  6: '🐴', 7: '🐑', 8: '🐵', 9: '🐔', 10: '🐶', 11: '🐷',
};

function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    return isLeap ? 29 : 28;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function getDayOptions(year: number, month: number) {
  const n = getDaysInMonth(year, month);
  return Array.from({ length: n }, (_, i) => i + 1);
}

export default function BaziInput({ onSubmit, onBack }: BaziInputProps) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(2000);
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(12);
  const [minute, setMinute] = useState(0);
  const [gender, setGender] = useState('男');
  const [location, setLocation] = useState({ lon: 116.40, lat: 39.90, name: '北京' });
  const [showPicker, setShowPicker] = useState(false);

  // X/确认都会触发 onSave → 保存位置 + 关闭弹窗
  const handleLocationSave = (lon: number, lat: number, name: string) => {
    setLocation({ lon, lat, name });
    setShowPicker(false);
  };

  const getShengxiao = (y: number) => {
    const idx = (y - 4) % 12;
    return SHENGXIAO_EMOJI[idx] || '';
  };

  const handleSubmit = () => {
    const q = `${year}年${month}月${day}日 ${hour}:${String(minute).padStart(2, '0')} 性别${gender} 出生地${location.name}`;
    const params: Record<string, number> = {
      year, month, day, hour, minute,
      gender: gender === '男' ? 1 : 0,
      lon: Math.round(location.lon * 100) / 100,
    };
    onSubmit(q, params);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl gold-text font-bold mb-2">请输入生辰信息</h2>
      <p className="text-paper/40 text-sm mb-6">
        八字排盘采用<strong className="text-gold/70">真太阳时</strong>，请提供准确出生时间与地点
      </p>

      <div className="card space-y-4 mb-6">
        {/* 年份 */}
        <div>
          <label className="text-paper/50 text-xs mb-1 block">出生年份 {getShengxiao(year)}</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="input-field w-full">
            {YEAR_RANGE.map((y) => (<option key={y} value={y}>{y} 年</option>))}
          </select>
        </div>

        {/* 月日时分 四列 */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">月</label>
            <select value={month} onChange={(e) => { setMonth(Number(e.target.value)); const maxDays = getDaysInMonth(year, Number(e.target.value)); if (day > maxDays) setDay(maxDays); }} className="input-field w-full">
              {MONTHS.map((m) => <option key={m} value={m}>{m} 月</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">日</label>
            <select value={day} onChange={(e) => setDay(Number(e.target.value))} className="input-field w-full">
              {getDayOptions(year, month).map((d) => <option key={d} value={d}>{d} 日</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">时</label>
            <select value={hour} onChange={(e) => setHour(Number(e.target.value))} className="input-field w-full">
              {HOURS.map((h) => <option key={h} value={h}>{h} 时</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">分</label>
            <select value={minute} onChange={(e) => setMinute(Number(e.target.value))} className="input-field w-full">
              {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        {/* 性别 */}
        <div>
          <label className="text-paper/50 text-xs mb-1 block">性别</label>
          <div className="flex gap-2">
            {GENDERS.map((g) => (
              <button key={g} onClick={() => setGender(g)}
                className={`flex-1 py-2 rounded-lg text-sm transition-all ${
                  gender === g ? 'bg-gold/20 border border-gold text-gold' : 'border border-ink-border text-paper/50 hover:border-gold/30'
                }`}>
                {g === '男' ? '♂ 男' : '♀ 女'}
              </button>
            ))}
          </div>
        </div>

        {/* 出生地 - 地图选择器 */}
        <div>
          <label className="text-paper/50 text-xs mb-1 block">出生地点</label>
          <button
            onClick={() => setShowPicker(true)}
            className="w-full py-2.5 px-3 rounded-lg border border-ink-border text-left text-paper/70 hover:border-gold/30 transition-all text-sm flex items-center gap-2"
          >
            <span>📍</span>
            <span>{location.name}</span>
            <span className="text-paper/30 text-xs ml-auto">{location.lon.toFixed(2)}°E</span>
          </button>
        </div>
      </div>

      <div className="text-paper/30 text-xs mb-6 italic leading-relaxed">
        ⚠️ 北京时区(UTC+8) ≠ 真太阳时。每 1° 经度差 ≈4 分钟时差。
        <br/>📍 {location.name}（{location.lon.toFixed(2)}°E），排盘时将自动校正为真太阳时。
      </div>

      <div className="flex gap-3">
        <button onClick={onBack} className="btn-secondary flex-1">返回</button>
        <button onClick={handleSubmit} className="btn-primary flex-1">开始排盘 📅</button>
      </div>

      {/* 地图选择器弹窗 */}
      {showPicker && (
        <LocationPicker
          initialLon={location.lon}
          initialLat={location.lat}
          initialName={location.name}
          onSave={handleLocationSave}
        />
      )}
    </div>
  );
}
