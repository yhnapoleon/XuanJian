import { motion } from 'framer-motion';

interface Props {
  active?: boolean;
  compact?: boolean;
  method?: string | null;
}

const METHOD_LABELS: Record<string, string> = {
  meihua: '梅花',
  liuyao: '六爻',
  bazi: '八字',
  lingqian: '灵签',
  ziwei: '紫微',
};

const RING_SYMBOLS = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

export default function QiongguanArray({ active = false, compact = false, method }: Props) {
  const sizeClass = compact ? 'w-16 h-16' : 'w-64 h-64';
  const label = method ? METHOD_LABELS[method] || method : '穷观阵';

  return (
    <div className={`qiongguan-array ${sizeClass} ${active ? 'is-active' : ''}`}>
      <motion.div
        className="qiongguan-ring qiongguan-ring-outer"
        animate={{ rotate: active ? 360 : 120 }}
        transition={{ duration: active ? 12 : 34, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="qiongguan-ring qiongguan-ring-mid"
        animate={{ rotate: active ? -360 : -90 }}
        transition={{ duration: active ? 9 : 28, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="qiongguan-ring qiongguan-ring-inner"
        animate={{ scale: active ? [0.92, 1.03, 0.92] : [0.96, 1, 0.96] }}
        transition={{ duration: active ? 2.4 : 5, repeat: Infinity, ease: 'easeInOut' }}
      />
      {!compact && RING_SYMBOLS.map((symbol, index) => {
        const angle = (index * 45 - 90) * (Math.PI / 180);
        const radius = 104;
        return (
          <span
            key={symbol}
            className="qiongguan-symbol"
            style={{
              left: `calc(50% + ${Math.cos(angle) * radius}px)`,
              top: `calc(50% + ${Math.sin(angle) * radius}px)`,
            }}
          >
            {symbol}
          </span>
        );
      })}
      <div className="qiongguan-core">
        <span>{compact ? '阵' : label}</span>
      </div>
    </div>
  );
}
