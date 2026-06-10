import { useState } from 'react';
import { motion } from 'framer-motion';
import type { Preference } from '../../types';

const DIMENSIONS = [
  { id: 'career', name: '💼 事业/学业', color: '#c9a96e' },
  { id: 'relationship', name: '❤️ 感情/人际', color: '#e07070' },
  { id: 'wealth', name: '💰 财运/决策', color: '#70c970' },
  { id: 'health', name: '🏠 家庭/健康', color: '#7090d0' },
];

export default function PreferencePanel({
  preferences,
  onDone,
  onBack,
}: {
  preferences: Preference[];
  onDone: (p: Preference[]) => void;
  onBack: () => void;
}) {
  const [weights, setWeights] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    preferences.forEach((p) => (map[p.dimension] = p.weight));
    return map;
  });

  const handleSetWeight = (dim: string, w: number) => {
    setWeights((prev) => ({ ...prev, [dim]: w }));
  };

  const handleDone = () => {
    const prefs: Preference[] = DIMENSIONS.map((d) => ({
      dimension: d.id,
      weight: weights[d.id] || 0.25,
    }));
    onDone(prefs);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl gold-text font-bold mb-2">您更关注哪些方面？</h2>
      <p className="text-paper/40 text-sm mb-6">拖动调整各维度权重，AI 将据此调整解读重点</p>

      <div className="space-y-5">
        {DIMENSIONS.map((dim, i) => {
          const w = weights[dim.id] || 0;
          return (
            <motion.div
              key={dim.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-paper text-sm">{dim.name}</span>
                <span className="text-gold text-sm font-bold">
                  {Math.round(w * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(w * 100)}
                onChange={(e) =>
                  handleSetWeight(dim.id, parseInt(e.target.value) / 100)
                }
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, ${dim.color}44, ${dim.color})`,
                  accentColor: dim.color,
                }}
              />
            </motion.div>
          );
        })}
      </div>

      <div className="flex gap-3 mt-8">
        <button onClick={onBack} className="btn-secondary flex-1">返回</button>
        <button onClick={handleDone} className="btn-primary flex-1">
          确认并继续
        </button>
      </div>
    </div>
  );
}
