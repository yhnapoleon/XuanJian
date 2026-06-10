import { motion } from 'framer-motion';
import type { DivinationMethod } from '../../types';
import AncientCoin from './AncientCoin';

const METHODS: { id: DivinationMethod; name: string; desc: string; icon: React.ReactNode; available: boolean }[] = [
  { id: 'meihua', name: '梅花易数', desc: '以数起卦，万象皆可占。最灵活最常用的占卜方式。', icon: '🌸', available: true },
  { id: 'liuyao', name: '六爻纳甲', desc: '铜钱摇卦，六亲六兽，精准深入。解卦最详尽的体系。', icon: <AncientCoin size={28} className="text-amber-400" />, available: true },
  { id: 'lingqian', name: '灵签占辞', desc: '随机抽取卦辞爻辞，适合快速解惑。', icon: '🏷️', available: true },
  { id: 'bazi', name: '八字简批', desc: '以生辰八字推命理格局。', icon: '📅', available: true },
  { id: 'ziwei', name: '紫微斗数', desc: '12宫星盘排定，14主星+辅星+四化。探究命运的全维星图。', icon: '🔮', available: true },
];

export default function MethodSelector({ onSelect }: { onSelect: (m: DivinationMethod) => void }) {
  return (
    <div className="p-6">
      <h2 className="text-2xl gold-text font-bold mb-2">选择占卜方式</h2>
      <p className="text-paper/40 text-sm mb-6">心诚则灵，选择一种与您相应的方法</p>

      <div className="space-y-3">
        {METHODS.map((m, i) => (
          <motion.button
            key={m.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            onClick={() => m.available && onSelect(m.id)}
            disabled={!m.available}
            className={`w-full text-left card flex items-start gap-4 transition-all ${
              m.available
                ? 'hover:border-gold/50 cursor-pointer'
                : 'opacity-40 cursor-not-allowed'
            }`}
          >
            <span className="text-3xl">{m.icon}</span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg text-paper font-bold">{m.name}</h3>
                {!m.available && (
                  <span className="text-xs text-gold/50 border border-gold/30 rounded px-1.5 py-0.5">
                    即将推出
                  </span>
                )}
              </div>
              <p className="text-paper/40 text-sm mt-1">{m.desc}</p>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
