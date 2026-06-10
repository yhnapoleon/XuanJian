import { motion } from 'framer-motion';
import type { DivinationMethod, MeihuaSubMethod } from '../../types';

const BAGUA = [
  { id: 1, name: '乾', symbol: '☰', nature: '天' },
  { id: 2, name: '兑', symbol: '☱', nature: '泽' },
  { id: 3, name: '离', symbol: '☲', nature: '火' },
  { id: 4, name: '震', symbol: '☳', nature: '雷' },
  { id: 5, name: '巽', symbol: '☴', nature: '风' },
  { id: 6, name: '坎', symbol: '☵', nature: '水' },
  { id: 7, name: '艮', symbol: '☶', nature: '山' },
  { id: 8, name: '坤', symbol: '☷', nature: '地' },
];

const LINE_MAP: Record<number, number[]> = {
  1: [1, 1, 1],
  2: [1, 1, 0],
  3: [1, 0, 1],
  4: [1, 0, 0],
  5: [0, 1, 1],
  6: [0, 1, 0],
  7: [0, 0, 1],
  8: [0, 0, 0],
};

const CAST_STEPS = ['取数', '上卦', '下卦', '动爻', '成卦'];

function numberToGua(num: number) {
  return ((Math.max(1, Math.floor(num || 1)) - 1) % 8) + 1;
}

function numberToYao(num: number) {
  return ((Math.max(1, Math.floor(num || 1)) - 1) % 6) + 1;
}

function guaInfo(id: number) {
  return BAGUA.find(g => g.id === id) || BAGUA[0];
}

function LineMark({ value, active }: { value: number; active?: boolean }) {
  if (value) {
    return <span className={`h-2.5 flex-1 rounded-full ${active ? 'bg-amber-300' : 'bg-gold'}`} />;
  }
  return (
    <>
      <span className={`h-2.5 flex-1 rounded-full ${active ? 'bg-amber-300' : 'bg-paper/45'}`} />
      <span className="w-5 shrink-0" />
      <span className={`h-2.5 flex-1 rounded-full ${active ? 'bg-amber-300' : 'bg-paper/45'}`} />
    </>
  );
}

function HexagramLines({ shang, xia, dongYao }: { shang: number; xia: number; dongYao: number }) {
  const lines = [...LINE_MAP[xia], ...LINE_MAP[shang]];

  return (
    <div className="mx-auto w-full max-w-[300px] rounded-lg border border-paper/5 bg-black/20 px-4 py-3">
      <div className="flex flex-col-reverse gap-2.5">
        {lines.map((line, index) => {
          const position = index + 1;
          const isDong = position === dongYao;
          return (
            <motion.div
              key={position}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.72 + position * 0.12 }}
              className="grid grid-cols-[36px_1fr_24px] items-center gap-2"
            >
              <span className="text-xs text-paper/35">{['初', '二', '三', '四', '五', '上'][index]}爻</span>
              <span className="flex items-center gap-4">
                <LineMark value={line} active={isDong} />
              </span>
              <span className="text-xs text-amber-300">{isDong ? '动' : ''}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function FlowPetals({ compact }: { compact: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {[0, 1, 2, 3, 4, 5].map(i => (
        <motion.span
          key={i}
          className="absolute h-2.5 w-2.5 rounded-full bg-rose-200/45 shadow-[0_0_16px_rgba(251,207,232,0.26)]"
          initial={{ x: `${10 + i * 15}%`, y: compact ? -12 : -18, opacity: 0 }}
          animate={{
            x: [`${10 + i * 15}%`, `${18 + i * 11}%`, `${42 + (i % 3) * 8}%`],
            y: compact ? [-12, 54, 118] : [-18, 76, 180],
            opacity: [0, 0.8, 0],
            scale: [0.7, 1, 0.45],
          }}
          transition={{ duration: 2.7, repeat: Infinity, delay: i * 0.28, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

export default function HexagramCast({
  casting,
  method = 'meihua',
  subMethod = 'number',
  params = {},
  compact = false,
}: {
  casting: boolean;
  method?: DivinationMethod;
  subMethod?: MeihuaSubMethod;
  params?: Record<string, any>;
  compact?: boolean;
}) {
  if (method !== 'meihua') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-7.5rem)] p-8">
        <motion.div
          className="relative w-32 h-32 mb-8"
          animate={casting ? { rotateY: [0, 720, 1440, 2160] } : {}}
          transition={{ duration: 2, ease: 'easeOut' }}
        >
          <div className="w-24 h-24 rounded-full bg-gold/80 mx-auto flex items-center justify-center border-4 border-gold shadow-xl shadow-gold/20">
            <div className="w-8 h-8 rounded-sm bg-ink-bg/60 flex items-center justify-center">
              <span className="text-gold text-lg font-bold">⚊</span>
            </div>
          </div>
          <div className="absolute inset-0 rounded-full border border-gold/20 animate-ping" />
        </motion.div>
        <motion.p className="text-gold text-lg" animate={casting ? { opacity: [0.3, 1, 0.3] } : {}}>
          {casting ? '卦象显现中...' : '卦象已定'}
        </motion.p>
      </div>
    );
  }

  const nums = [
    Number(params.num1 || 1),
    Number(params.num2 || 2),
    Number(params.num3 || 3),
  ];
  const shang = numberToGua(nums[0]);
  const xia = numberToGua(nums[1]);
  const dongYao = numberToYao(nums[2]);
  const shangInfo = guaInfo(shang);
  const xiaInfo = guaInfo(xia);
  const sourceLabel = subMethod === 'time' ? '以此刻取数' : subMethod === 'random' ? '观象取数' : '数字起卦';

  return (
    <div className={`flex flex-col items-center justify-center ${compact ? 'p-0' : 'min-h-[calc(100vh-7.5rem)] p-6'}`}>
      <div className={`relative w-full ${compact ? 'max-w-none rounded-xl p-4' : 'max-w-[560px] rounded-2xl p-5'} border border-gold/20 bg-[radial-gradient(circle_at_50%_14%,rgba(201,169,110,0.14),transparent_32%),linear-gradient(180deg,rgba(10,14,26,0.96),rgba(7,8,18,0.98))] overflow-hidden`}>
        <FlowPetals compact={compact} />
        <div className="relative z-10">
        <div className="mb-4 flex items-center justify-center gap-1.5">
          {CAST_STEPS.map((step, index) => (
            <motion.span
              key={step}
              className="rounded-full border border-gold/15 bg-black/20 px-2 py-1 text-[11px] text-paper/45"
              animate={casting ? {
                color: index < 4 ? ['rgba(245,240,232,0.45)', 'rgba(240,208,128,0.95)', 'rgba(245,240,232,0.45)'] : 'rgba(240,208,128,0.9)',
                borderColor: ['rgba(201,169,110,0.15)', 'rgba(201,169,110,0.55)', 'rgba(201,169,110,0.15)'],
              } : {}}
              transition={{ duration: 1.2, repeat: Infinity, delay: index * 0.28 }}
            >
              {step}
            </motion.span>
          ))}
        </div>
        <div className={`relative ${compact ? 'min-h-[96px]' : 'min-h-[120px]'}`}>
          <div className="absolute inset-x-0 top-5 h-px bg-gradient-to-r from-transparent via-gold/25 to-transparent" />
          <div className="relative flex justify-center gap-3">
            {nums.map((num, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: -18, rotate: -4 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ delay: index * 0.16, duration: 0.45 }}
                className={`${compact ? 'w-[31%] px-2 py-2' : 'w-[30%] px-3 py-3'} min-w-0 rounded-lg border border-gold/15 bg-black/20 text-center`}
              >
                <div className="text-paper/35 text-xs">{['上卦数', '下卦数', '动爻数'][index]}</div>
                <motion.div
                  className={`${compact ? 'text-xl' : 'text-2xl'} mt-1 font-bold text-gold`}
                  animate={casting ? { opacity: [0.55, 1, 0.85] } : {}}
                  transition={{ duration: 1.2, repeat: Infinity, delay: index * 0.12 }}
                >
                  {num}
                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className={`grid ${compact ? 'grid-cols-3 gap-2' : 'grid-cols-1 sm:grid-cols-3 gap-3'}`}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.42 }}
            className="rounded-lg border border-gold/10 bg-black/20 p-3 text-center"
          >
            <div className="text-paper/35 text-xs">{nums[0]} % 8</div>
            <div className="mt-1 text-xl text-gold">{shangInfo.symbol}</div>
            <div className="text-sm text-paper/70">上卦 {shangInfo.name}为{shangInfo.nature}</div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.58 }}
            className="rounded-lg border border-gold/10 bg-black/20 p-3 text-center"
          >
            <div className="text-paper/35 text-xs">{nums[1]} % 8</div>
            <div className="mt-1 text-xl text-gold">{xiaInfo.symbol}</div>
            <div className="text-sm text-paper/70">下卦 {xiaInfo.name}为{xiaInfo.nature}</div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.74 }}
            className="rounded-lg border border-amber-300/15 bg-amber-300/5 p-3 text-center"
          >
            <div className="text-paper/35 text-xs">{nums[2]} % 6</div>
            <div className="mt-1 text-xl text-amber-300">{dongYao}</div>
            <div className="text-sm text-paper/70">动爻落位</div>
          </motion.div>
        </div>

        <div className={compact ? 'mt-3' : 'mt-4'}>
          <HexagramLines shang={shang} xia={xia} dongYao={dongYao} />
        </div>

        <div className="mt-4 text-center">
          <motion.p
            className="text-gold text-sm font-bold"
            animate={casting ? { opacity: [0.45, 1, 0.45] } : {}}
            transition={{ duration: 1.6, repeat: Infinity }}
          >
            {sourceLabel}，本互变三卦正在展开…
          </motion.p>
          <p className="text-paper/30 text-xs mt-1">取数成象，上下成卦，动爻引变</p>
        </div>
        </div>
      </div>
    </div>
  );
}
