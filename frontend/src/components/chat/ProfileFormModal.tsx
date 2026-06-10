import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { castDivination, saveProfile } from '../../services/api';
import LocationPicker from '../divination/LocationPicker';

interface Props {
  onComplete: (data: Record<string, any>) => void;
  onClose: () => void;
  initialData?: Record<string, any> | null;
}

export default function ProfileFormModal({ onComplete, onClose, initialData }: Props) {
  const init = initialData || {};
  const initBirth = init.birth || {};
  const [name, setName] = useState(init.name || '');
  const [year, setYear] = useState(initBirth.year || 2000);
  const [month, setMonth] = useState(initBirth.month || 1);
  const [day, setDay] = useState(initBirth.day || 1);
  const [hour, setHour] = useState(initBirth.hour || 12);
  const [minute, setMinute] = useState(initBirth.minute || 0);
  const [gender, setGender] = useState(initBirth.gender ?? 1);
  const [occupation, setOccupation] = useState(init.occupation || '');
  const [hobbies, setHobbies] = useState(init.hobbies || '');
  const [goals, setGoals] = useState(init.goals || '');
  const [relationship, setRelationship] = useState(init.relationship || '');
  const [location, setLocation] = useState(
    initBirth.locationName
      ? { lon: initBirth.lon || 116.40, lat: initBirth.lat || 39.90, name: initBirth.locationName }
      : { lon: 116.40, lat: 39.90, name: '北京' }
  );
  const [showPicker, setShowPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const daysInMonth = new Date(year, month, 0).getDate();

  const handleSubmit = async () => {
    setSubmitting(true);

    // 1. 先起八字
    let baziHexagram = null;
    try {
      baziHexagram = (await castDivination({
        method: 'bazi',
        params: { year, month, day, hour, minute, gender, lon: location.lon },
      })).hexagram;
    } catch { /* 八字失败不阻塞 */ }

    // 2. 更新画像
    const profileData: Record<string, any> = {};
    if (name) profileData['name'] = name;
    if (occupation) profileData['occupation'] = occupation;
    if (hobbies) profileData['hobbies'] = hobbies;
    if (goals) profileData['goals'] = goals;
    if (relationship) profileData['relationship'] = relationship;
    // bazi 不存入档案，存入卜测记录。档案仅存原始 birth 数据
    profileData['birth'] = { year, month, day, hour, minute, gender, lon: location.lon, lat: location.lat, locationName: location.name };

    try {
      await saveProfile(profileData);
    } catch {}

    onComplete({ ...profileData, baziHexagram });
  };

  const inputClass = "w-full bg-ink-bg border border-ink-border rounded-lg px-3 py-2 text-sm text-paper placeholder-paper/20 focus:outline-none focus:border-gold/40 transition-colors";
  const selectClass = "bg-ink-bg border border-ink-border rounded-lg px-2 py-2 text-sm text-paper focus:outline-none focus:border-gold/40";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', duration: 0.5 }}
          className="bg-[#0a0a1a] border border-gold/30 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl shadow-gold/5"
        >
          {/* Header */}
          <div className="sticky top-0 bg-[#0a0a1a] border-b border-ink-border px-6 py-4 flex items-center justify-between z-10">
            <div>
              <h2 className="text-gold text-lg font-bold">📜 穷观阵 · 档案录入</h2>
              <p className="text-paper/30 text-xs mt-0.5">爻光需要这些来为你推演天机</p>
            </div>
            <button onClick={onClose} className="text-paper/30 hover:text-paper text-xl leading-none">
              ×
            </button>
          </div>

          {/* Body */}
          <div className="px-6 py-4 space-y-4">
            {/* 称谓 */}
            <div>
              <label className="text-paper/50 text-xs mb-1 block">🔤 称谓</label>
              <input
                type="text" value={name} onChange={e => setName(e.target.value)}
                placeholder="怎么称呼你？"
                className={inputClass}
              />
            </div>

            {/* 生辰八字 */}
            <div>
              <label className="text-paper/50 text-xs mb-1 block">📅 生辰八字</label>
              <div className="grid grid-cols-4 gap-2 mb-2">
                <select value={year} onChange={e => setYear(+e.target.value)} className={selectClass}>
                  {Array.from({length: 60}, (_, i) => (
                    <option key={i} value={1980 + i}>{1980 + i}年</option>
                  ))}
                </select>
                <select value={month} onChange={e => setMonth(+e.target.value)} className={selectClass}>
                  {Array.from({length: 12}, (_, i) => <option key={i} value={i + 1}>{i + 1}月</option>)}
                </select>
                <select value={day} onChange={e => setDay(+e.target.value)} className={selectClass}>
                  {Array.from({length: daysInMonth}, (_, i) => <option key={i} value={i + 1}>{i + 1}日</option>)}
                </select>
                <select value={gender} onChange={e => setGender(+e.target.value)} className={selectClass}>
                  <option value={1}>♂ 男</option>
                  <option value={0}>♀ 女</option>
                </select>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <select value={hour} onChange={e => setHour(+e.target.value)} className={selectClass}>
                  {Array.from({length: 24}, (_, i) => <option key={i} value={i}>{i}时</option>)}
                </select>
                <select value={minute} onChange={e => setMinute(+e.target.value)} className={selectClass}>
                  {Array.from({length: 60}, (_, i) => <option key={i} value={i}>{i}分</option>)}
                </select>
                <button
                  onClick={() => setShowPicker(!showPicker)}
                  className={`col-span-2 ${selectClass} text-left text-paper/50 hover:border-gold/30`}
                >
                  📍 {location.name}
                </button>
              </div>

              {/* 地图选点 */}
              {showPicker && (
                <div className="mt-2 border border-gold/20 rounded-xl overflow-hidden" style={{ height: 280 }}>
                  <LocationPicker
                    initialLon={location.lon}
                    initialLat={location.lat}
                    initialName={location.name}
                    onSave={(lon, lat, name) => {
                      setLocation({ lon, lat, name });
                      setShowPicker(false);
                    }}
                  />
                </div>
              )}
            </div>

            {/* 职业 */}
            <div>
              <label className="text-paper/50 text-xs mb-1 block">💼 职业</label>
              <input
                type="text" value={occupation} onChange={e => setOccupation(e.target.value)}
                placeholder="做什么行当？"
                className={inputClass}
              />
            </div>

            {/* 兴趣 */}
            <div>
              <label className="text-paper/50 text-xs mb-1 block">🎯 兴趣</label>
              <input
                type="text" value={hobbies} onChange={e => setHobbies(e.target.value)}
                placeholder="平时喜欢做什么？"
                className={inputClass}
              />
            </div>

            {/* 目标 */}
            <div>
              <label className="text-paper/50 text-xs mb-1 block">🎯 目标</label>
              <input
                type="text" value={goals} onChange={e => setGoals(e.target.value)}
                placeholder="最近想达成什么？"
                className={inputClass}
              />
            </div>

            {/* 感情 */}
            <div>
              <label className="text-paper/50 text-xs mb-1 block">❤️ 感情状况</label>
              <select value={relationship} onChange={e => setRelationship(e.target.value)} className={selectClass + ' w-full'}>
                <option value="">（可不答）</option>
                <option value="单身">单身</option>
                <option value="恋爱中">恋爱中</option>
                <option value="已婚">已婚</option>
              </select>
            </div>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 bg-[#0a0a1a] border-t border-ink-border px-6 py-4">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm disabled:opacity-50"
            >
              {submitting ? '穷观阵录入中…' : (initialData ? '📡 更新档案' : '📡 提交档案 · 入穷观阵')}
            </button>
            <p className="text-paper/20 text-xs text-center mt-2">
              这些信息只存于你的本地设备，爻光代为保管
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
