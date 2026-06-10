import React, { useState } from 'react';
import LocationPicker from './LocationPicker';

interface Props {
  onSubmit: (params: Record<string, any>) => void;
}

export default function ZiweiInput({ onSubmit }: Props) {
  const now = new Date();
  const [year, setYear] = useState(1990);
  const [month, setMonth] = useState(6);
  const [day, setDay] = useState(15);
  const [hour, setHour] = useState(12);
  const [minute, setMinute] = useState(0);
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [lon, setLon] = useState(120.0);
  const [locationName, setLocationName] = useState('北京');
  const [showPicker, setShowPicker] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const daysInMonth = new Date(year, month, 0).getDate();
  const dayOptions = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const validate = (): boolean => {
    const errs: string[] = [];
    if (year < 1900 || year > 2100) errs.push('年份需在1900-2100之间');
    if (day > daysInMonth) errs.push(`该月只有${daysInMonth}天`);
    if (errs.length) { setErrors(errs); return false; }
    setErrors([]);
    return true;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    onSubmit({ year, month, day, hour, minute, lon, gender: gender === '男' ? 1 : 0 });
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl text-amber-200 font-bold text-center">紫微斗数排盘</h2>
      <p className="text-sm text-amber-400/70 text-center">
        输入出生信息，排定十二宫星盘
      </p>

      {/* 日期 */}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs text-amber-400/60 mb-1">年</label>
          <input type="number" value={year} onChange={e => setYear(Number(e.target.value))}
            className="w-full bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2 text-amber-100 text-sm focus:outline-none focus:border-amber-500"
            min={1900} max={2100} />
        </div>
        <div>
          <label className="block text-xs text-amber-400/60 mb-1">月</label>
          <select value={month} onChange={e => setMonth(Number(e.target.value))}
            className="w-full bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2 text-amber-100 text-sm focus:outline-none focus:border-amber-500">
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
              <option key={m} value={m}>{m}月</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-amber-400/60 mb-1">日</label>
          <select value={day} onChange={e => setDay(Number(e.target.value))}
            className="w-full bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2 text-amber-100 text-sm focus:outline-none focus:border-amber-500">
            {dayOptions.map(d => (
              <option key={d} value={d}>{d}日</option>
            ))}
          </select>
        </div>
      </div>

      {/* 时间 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-amber-400/60 mb-1">时（0-23）</label>
          <input type="number" value={hour} onChange={e => setHour(Number(e.target.value))}
            className="w-full bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2 text-amber-100 text-sm focus:outline-none focus:border-amber-500"
            min={0} max={23} />
        </div>
        <div>
          <label className="block text-xs text-amber-400/60 mb-1">分</label>
          <input type="number" value={minute} onChange={e => setMinute(Number(e.target.value))}
            className="w-full bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2 text-amber-100 text-sm focus:outline-none focus:border-amber-500"
            min={0} max={59} />
        </div>
      </div>

      {/* 性别 */}
      <div>
        <label className="block text-xs text-amber-400/60 mb-2">性别</label>
        <div className="flex gap-3">
          {['男', '女'].map(g => (
            <button key={g} onClick={() => setGender(g as '男' | '女')}
              className={`flex-1 py-2 rounded text-sm transition-all ${
                gender === g
                  ? 'bg-amber-600/40 border border-amber-500 text-amber-100'
                  : 'bg-amber-950/30 border border-amber-700/30 text-amber-400/60 hover:border-amber-600/50'
              }`}>{g}</button>
          ))}
        </div>
      </div>

      {/* 出生地点 */}
      <div>
        <label className="block text-xs text-amber-400/60 mb-2">出生地点（影响真太阳时/命宫方位）</label>
        <button onClick={() => setShowPicker(true)}
          className="w-full bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2 text-left text-amber-100 text-sm hover:border-amber-500 transition-colors">
          📍 {locationName}（经度 {lon.toFixed(1)}°）
        </button>
      </div>

      {errors.length > 0 && (
        <div className="bg-red-950/40 border border-red-700/30 rounded p-3">
          {errors.map((e, i) => <p key={i} className="text-red-300 text-sm">{e}</p>)}
        </div>
      )}

      <button onClick={handleSubmit}
        className="w-full py-3 rounded bg-amber-600/60 hover:bg-amber-500/60 text-amber-100 font-bold transition-all">
        排定紫微星盘
      </button>

      {showPicker && (
        <LocationPicker
          lat={39.9}
          lon={lon}
          name={locationName}
          onConfirm={(lat, lng, name) => {
            setLon(Number(lng.toFixed(2)));
            setLocationName(name);
            setShowPicker(false);
          }}
          onClose={() => setShowPicker(false)}
        />
      )}
    </div>
  );
}
