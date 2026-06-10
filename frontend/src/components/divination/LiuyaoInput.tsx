import { useState } from 'react';
import LocationPicker from './LocationPicker';

interface Props {
  onSubmit: (q: string, params: Record<string, any>) => void;
  onBack: () => void;
}

export default function LiuyaoInput({ onSubmit, onBack }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [day, setDay] = useState(now.getDate());
  const [gender, setGender] = useState('男');
  const [location, setLocation] = useState({ lon: 116.40, lat: 39.90, name: '北京' });
  const [showPicker, setShowPicker] = useState(false);

  // X/确认都会触发 onSave → 保存位置 + 关闭弹窗
  const handleLocationSave = (lon: number, lat: number, name: string) => {
    setLocation({ lon, lat, name });
    setShowPicker(false);
  };
  const [question, setQuestion] = useState('');

  const handleSubmit = () => {
    const q = question || '占问吉凶';
    const params: Record<string, any> = {
      year, month, day,
      ri_gan: '', ri_zhi: '', yue_zhi: '',
      gender: gender === '男' ? 1 : 0,
      lon: Math.round(location.lon * 100) / 100,
    };
    onSubmit(q, params);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl gold-text font-bold mb-2">六爻起卦信息</h2>
      <p className="text-paper/40 text-sm mb-6">
        提供起卦时间与地点，随后可选择手动摇卦或逐一摇卦
      </p>

      <div className="card space-y-4 mb-6">
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">年</label>
            <select value={year} onChange={e => setYear(+e.target.value)} className="input-field w-full">
              {Array.from({ length: 30 }, (_, i) => now.getFullYear() - 15 + i).map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">月</label>
            <select value={month} onChange={e => setMonth(+e.target.value)} className="input-field w-full">
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{m}月</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-paper/50 text-xs mb-1 block">日</label>
            <select value={day} onChange={e => setDay(+e.target.value)} className="input-field w-full">
              {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
                <option key={d} value={d}>{d}日</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-paper/50 text-xs mb-1 block">性别</label>
          <div className="flex gap-2">
            {['男', '女'].map(g => (
              <button key={g} onClick={() => setGender(g)}
                className={`flex-1 py-2 rounded-lg text-sm transition-all ${
                  gender === g ? 'bg-gold/20 border border-gold text-gold' : 'border border-ink-border text-paper/50'
                }`}>
                {g === '男' ? '♂ 男' : '♀ 女'}
              </button>
            ))}
          </div>
        </div>

        {/* 地点选择 - 地图 */}
        <div>
          <label className="text-paper/50 text-xs mb-1 block">起卦地点</label>
          <button
            onClick={() => setShowPicker(true)}
            className="w-full py-2.5 px-3 rounded-lg border border-ink-border text-left text-paper/70 hover:border-gold/30 transition-all text-sm flex items-center gap-2"
          >
            <span>📍</span>
            <span>{location.name}</span>
            <span className="text-paper/30 text-xs ml-auto">{location.lon.toFixed(2)}°E</span>
          </button>
        </div>

        <div>
          <label className="text-paper/50 text-xs mb-1 block">所问之事（可选）</label>
          <input type="text" value={question} onChange={e => setQuestion(e.target.value)}
            placeholder="如：问事业、问财运、问感情..."
            className="input-field w-full" />
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={onBack} className="btn-secondary flex-1">返回</button>
        <button onClick={handleSubmit} className="btn-primary flex-1">选择摇卦方式</button>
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
