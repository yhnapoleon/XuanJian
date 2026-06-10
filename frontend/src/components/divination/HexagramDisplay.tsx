import { motion } from 'framer-motion';
import type { HexagramResult, GuaInfo } from '../../types';

export default function HexagramDisplay({ hexagram }: { hexagram: HexagramResult }) {
  const { ben_gua, hu_gua, bian_gua, dong_yao } = hexagram;

  return (
    <div className="card space-y-4">
      {/* 本卦 */}
      <GuaCard gua={ben_gua} label="本卦" highlight dongYao={dong_yao} />

      {/* 互卦 + 变卦 */}
      <div className="flex gap-3">
        {hu_gua && (
          <div className="flex-1">
            <GuaCard gua={hu_gua} label="互卦" />
          </div>
        )}
        {bian_gua && (
          <div className="flex-1">
            <GuaCard gua={bian_gua} label="变卦" variant />
          </div>
        )}
      </div>

      {/* 动爻信息 */}
      {dong_yao.length > 0 && (
        <p className="text-gold/70 text-xs text-center">
          动爻：第{dong_yao.map(String).join('、')}爻
        </p>
      )}
    </div>
  );
}

function GuaCard({
  gua,
  label,
  highlight,
  variant,
  dongYao,
}: {
  gua: GuaInfo;
  label: string;
  highlight?: boolean;
  variant?: boolean;
  dongYao?: number[];
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={`rounded-lg p-4 border ${
        highlight
          ? 'border-gold/50 bg-gold/5'
          : variant
          ? 'border-vermilion/30 bg-vermilion/5'
          : 'border-ink-border bg-ink-bg/50'
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-paper/40">{label}</span>
        <span className="text-gold font-bold">{gua.name}</span>
      </div>

      {/* 六爻线 */}
      <div className="flex flex-col-reverse items-center gap-1.5">
        {gua.yao_lines.map((yao, i) => {
          const pos = yao.position;
          const isDong = dongYao?.includes(pos);

          return (
            <motion.div
              key={pos}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: i * 0.08, duration: 0.3 }}
              className="flex items-center gap-2 w-full"
            >
              <span className="text-paper/30 text-xs w-5 text-right">
                {['上', '五', '四', '三', '二', '初'][i]}
              </span>
              <div className="flex-1 h-5 flex items-center">
                {yao.value === 1 ? (
                  // 阳爻 ⚊ 一条长线
                  <div
                    className={`h-1 rounded-full flex-1 ${
                      isDong ? 'bg-gold shadow-glow' : 'bg-gold/60'
                    }`}
                    style={
                      isDong ? { boxShadow: '0 0 8px #c9a96e' } : undefined
                    }
                  />
                ) : (
                  // 阴爻 ⚋ 两条短线
                  <div className="flex-1 flex gap-2">
                    <div
                      className={`h-1 rounded-full flex-1 ${
                        isDong ? 'bg-gold shadow-glow' : 'bg-gold/40'
                      }`}
                    />
                    <div
                      className={`h-1 rounded-full flex-1 ${
                        isDong ? 'bg-gold shadow-glow' : 'bg-gold/40'
                      }`}
                    />
                  </div>
                )}
              </div>
              {isDong && <span className="text-gold text-xs">○</span>}
            </motion.div>
          );
        })}
      </div>

      {/* 八卦符号 */}
      <div className="flex justify-between mt-2">
        <span className="text-paper/30 text-xs">
          {gua.shang_gua.symbol} {gua.shang_gua.name}
        </span>
        <span className="text-paper/30 text-xs">
          {gua.xia_gua.symbol} {gua.xia_gua.name}
        </span>
      </div>
    </motion.div>
  );
}
