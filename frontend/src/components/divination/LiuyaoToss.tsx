import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
import AncientCoin from './AncientCoin';

type LineType = '老阳' | '少阳' | '少阴' | '老阴';
type TossPhase = 'mode' | 'ready' | 'tossing' | 'done';
type TossMode = 'manual' | 'sequence';

interface TossedLine {
  position: number;
  label: string;
  type: LineType;
  value: 6 | 7 | 8 | 9;
  isMoving: boolean;
  coinResult: number[];
}

const LABELS = ['初', '二', '三', '四', '五', '上'];

const LINE_DISPLAY: Record<LineType, { symbol: string; desc: string; cls: string; lineCls: string }> = {
  老阳: { symbol: '━━○', desc: '老阳 · 动爻变阴', cls: 'text-amber-300', lineCls: 'bg-amber-300' },
  少阳: { symbol: '━━━', desc: '少阳 · 静爻', cls: 'text-gold', lineCls: 'bg-gold' },
  少阴: { symbol: '━ ━', desc: '少阴 · 静爻', cls: 'text-paper/55', lineCls: 'bg-paper/45' },
  老阴: { symbol: '━×━', desc: '老阴 · 动爻变阳', cls: 'text-cyan-300', lineCls: 'bg-cyan-300' },
};

const COIN_FACE = {
  1: { title: '阳面', mark: '阳', sub: '正', cls: 'border-gold/70 bg-gold/20 text-gold-light' },
  0: { title: '阴面', mark: '阴', sub: '背', cls: 'border-cyan-200/35 bg-cyan-200/10 text-cyan-100' },
} as const;

function coinsToLine(coins: number[]): Pick<TossedLine, 'type' | 'value' | 'isMoving'> {
  const yangCount = coins.reduce((a, b) => a + b, 0);
  if (yangCount === 0) return { type: '老阴', value: 6, isMoving: true };
  if (yangCount === 1) return { type: '少阳', value: 7, isMoving: false };
  if (yangCount === 2) return { type: '少阴', value: 8, isMoving: false };
  return { type: '老阳', value: 9, isMoving: true };
}

function tossCoins() {
  return [0, 1, 2].map(() => (Math.random() > 0.5 ? 1 : 0));
}

function coinPatternText(coins: number[]) {
  const yangCount = coins.reduce((a, b) => a + b, 0);
  return `${yangCount} 阳 ${3 - yangCount} 阴`;
}

function CoinFace({ face, spinning = false }: { face: number; spinning?: boolean }) {
  const data = COIN_FACE[face as 0 | 1];

  return (
    <motion.span
      className={`relative grid h-14 w-14 place-items-center rounded-full border shadow-[0_0_24px_rgba(201,169,110,0.14)] ${data.cls}`}
      animate={spinning
        ? { rotateY: [0, 360, 720, 1080], y: [0, -42, 10, 0] }
        : { rotateY: 0, y: 0, x: 0 }}
      transition={{ duration: 0.72, ease: 'easeInOut' }}
      title={data.title}
    >
      <AncientCoin size={32} className="absolute opacity-35" />
      <span className="relative text-sm font-bold leading-none">{data.mark}</span>
      <span className="absolute bottom-1 text-[10px] opacity-65">{data.sub}</span>
    </motion.span>
  );
}

function VisualLine({ line }: { line: TossedLine }) {
  const d = LINE_DISPLAY[line.type];
  const isYang = line.value === 7 || line.value === 9;

  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      {isYang ? (
        <span className={`h-2.5 flex-1 rounded-full ${d.lineCls} shadow-[0_0_14px_rgba(201,169,110,0.22)]`} />
      ) : (
        <>
          <span className={`h-2.5 flex-1 rounded-full ${d.lineCls}`} />
          <span className="w-5" />
          <span className={`h-2.5 flex-1 rounded-full ${d.lineCls}`} />
        </>
      )}
      {line.isMoving && <span className={`w-5 text-center text-sm font-bold ${d.cls}`}>{line.value === 9 ? '○' : '×'}</span>}
    </div>
  );
}

export default function LiuyaoToss({
  onComplete,
  onBack,
}: {
  onComplete: (coin_values: number[]) => void;
  onBack: () => void;
}) {
  const [phase, setPhase] = useState<TossPhase>('mode');
  const [mode, setMode] = useState<TossMode>('manual');
  const [lines, setLines] = useState<TossedLine[]>([]);
  const [currentCoins, setCurrentCoins] = useState<number[]>([1, 0, 1]);
  const [shakePower, setShakePower] = useState(0);
  const autoTimerRef = useRef<number | null>(null);
  const dragX = useMotionValue(0);
  const trayRotate = useTransform(dragX, [-120, 120], [-7, 7]);

  const nextLabel = LABELS[lines.length] || '上';
  const canComplete = lines.length === 6;
  const latestLine = lines[lines.length - 1];

  const addLine = useCallback((coins: number[]) => {
    const lineCore = coinsToLine(coins);
    const newLine: TossedLine = {
      ...lineCore,
      position: lines.length + 1,
      label: LABELS[lines.length],
      coinResult: coins,
    };
    setCurrentCoins(coins);
    setLines(prev => [...prev, newLine]);
    setPhase(lines.length + 1 >= 6 ? 'done' : 'ready');
    setShakePower(0);
  }, [lines.length]);

  const performToss = useCallback((delay = 760) => {
    if (phase === 'tossing' || lines.length >= 6) return;
    setPhase('tossing');
    window.setTimeout(() => addLine(tossCoins()), delay);
  }, [addLine, lines.length, phase]);

  const startMode = (selectedMode: TossMode) => {
    setMode(selectedMode);
    setLines([]);
    setCurrentCoins([1, 0, 1]);
    setShakePower(0);
    setPhase('ready');
  };

  useEffect(() => {
    if (mode !== 'sequence' || phase !== 'ready' || lines.length >= 6) return;
    autoTimerRef.current = window.setTimeout(() => performToss(680), 580);
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, [lines.length, mode, performToss, phase]);

  const handleDragEnd = () => {
    const distance = Math.abs(dragX.get());
    dragX.set(0);
    if (phase !== 'ready') return;
    if (distance > 56 || shakePower >= 2) {
      performToss(720);
    } else {
      setShakePower(prev => Math.min(3, prev + 1));
    }
  };

  const movingCount = useMemo(() => lines.filter(l => l.isMoving).length, [lines]);

  return (
    <div className="p-6">
      <h2 className="text-2xl gold-text font-bold mb-2">六爻摇卦</h2>
      <p className="text-paper/40 text-sm mb-6">
        三枚铜钱成一爻，自初爻而上。可亲手摇，也可让穷观阵逐一代摇。
      </p>

      {phase === 'mode' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => startMode('manual')}
              className="card text-left hover:border-gold/50 transition-all group"
            >
              <div className="flex items-center gap-3 mb-3">
                <span className="grid h-10 w-10 place-items-center rounded-full border border-gold/30 text-gold group-hover:bg-gold/10">
                  <AncientCoin size={22} />
                </span>
                <div>
                  <div className="text-gold font-bold">手动摇卦</div>
                  <div className="text-paper/35 text-xs">按住铜钱拖动或连点蓄力</div>
                </div>
              </div>
              <p className="text-paper/45 text-sm leading-relaxed">每一爻都由你亲手摇出，适合正式占问。</p>
            </button>
            <button
              onClick={() => startMode('sequence')}
              className="card text-left hover:border-gold/50 transition-all group"
            >
              <div className="flex items-center gap-3 mb-3">
                <span className="grid h-10 w-10 place-items-center rounded-full border border-cyan-300/30 text-cyan-200 group-hover:bg-cyan-300/10">
                  六
                </span>
                <div>
                  <div className="text-gold font-bold">逐一摇卦</div>
                  <div className="text-paper/35 text-xs">自动依次摇出六爻</div>
                </div>
              </div>
              <p className="text-paper/45 text-sm leading-relaxed">保留六爻逐层生成的过程，节奏更快。</p>
            </button>
          </div>
          <button onClick={onBack} className="btn-secondary w-full">返回</button>
        </div>
      ) : (
        <>
          <div className="card mb-4 overflow-hidden">
            <div className="relative min-h-[220px] rounded-lg border border-gold/10 bg-[radial-gradient(circle_at_50%_35%,rgba(201,169,110,0.14),transparent_34%),linear-gradient(180deg,rgba(10,10,20,0.72),rgba(6,8,16,0.92))] px-4 py-6">
              <div className="absolute inset-x-8 bottom-7 h-12 rounded-[50%] bg-black/30 blur-sm" />
              <motion.div
                className="relative mx-auto flex h-32 max-w-[260px] cursor-grab items-center justify-center gap-4 rounded-[50%] border border-gold/20 bg-black/15 active:cursor-grabbing"
                style={{ rotate: trayRotate }}
                drag={mode === 'manual' && phase === 'ready' ? 'x' : false}
                dragConstraints={{ left: -120, right: 120 }}
                dragElastic={0.28}
                onDragEnd={handleDragEnd}
                onPointerDown={() => mode === 'manual' && phase === 'ready' && setShakePower(prev => Math.min(3, prev + 1))}
                animate={phase === 'tossing' ? { y: [0, -10, 4, 0], rotate: [0, -4, 4, 0] } : { y: 0 }}
                transition={{ duration: 0.72, ease: 'easeInOut' }}
              >
                {[0, 1, 2].map(i => (
                  <motion.span
                    key={i}
                    animate={phase === 'tossing'
                      ? { rotateY: [0, 360, 720, 1080], y: [0, -42 - i * 7, 10, 0], x: [0, (i - 1) * 18, (1 - i) * 8, 0] }
                      : { rotateY: 0, y: 0, x: 0 }}
                    transition={{ duration: 0.72, ease: 'easeInOut', delay: i * 0.04 }}
                  >
                    <CoinFace face={currentCoins[i]} />
                  </motion.span>
                ))}
              </motion.div>

              <div className="relative mt-5 text-center">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={`${phase}-${lines.length}-${shakePower}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="text-sm text-paper/45"
                  >
                    {phase === 'tossing'
                      ? `第 ${lines.length + 1} 爻正在落定…`
                      : phase === 'done'
                      ? `六爻已成，动爻 ${movingCount} 个`
                      : mode === 'manual'
                      ? `摇第 ${lines.length + 1} 次（${nextLabel}爻）：拖动铜钱或按下蓄力`
                      : `逐一摇卦中：第 ${lines.length + 1} 爻`}
                  </motion.p>
                </AnimatePresence>
                {mode === 'manual' && phase === 'ready' && (
                  <div className="mx-auto mt-3 flex max-w-[180px] gap-1">
                    {[0, 1, 2].map(i => (
                      <span key={i} className={`h-1.5 flex-1 rounded-full ${shakePower > i ? 'bg-gold' : 'bg-paper/10'}`} />
                    ))}
                  </div>
                )}
                {latestLine && phase !== 'tossing' && (
                  <motion.div
                    key={`latest-${latestLine.position}-${latestLine.value}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mx-auto mt-4 max-w-[360px] rounded-lg border border-gold/15 bg-black/20 px-4 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-paper/35">本次成爻</span>
                      <span className={`text-sm font-bold ${LINE_DISPLAY[latestLine.type].cls}`}>
                        {latestLine.label}爻 · {latestLine.type}（{latestLine.value}）
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs text-paper/45">
                      <span>{latestLine.coinResult.map(c => COIN_FACE[c as 0 | 1].title).join(' / ')}</span>
                      <span className="text-paper/20">=</span>
                      <span>{coinPatternText(latestLine.coinResult)}</span>
                      <span className="text-paper/20">=</span>
                      <span>{LINE_DISPLAY[latestLine.type].desc}</span>
                    </div>
                    {latestLine.position < 6 && (
                      <div className="mt-1 text-[11px] text-paper/25">完整卦名待六爻齐备后确定</div>
                    )}
                  </motion.div>
                )}
              </div>
            </div>
          </div>

          <div className="card mb-4">
            <div className="flex flex-col-reverse gap-2">
              {lines.map((line) => {
                const d = LINE_DISPLAY[line.type];
                return (
                  <motion.div
                    key={line.position}
                    initial={{ opacity: 0, x: -18, scale: 0.98 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                      line.isMoving ? 'border-amber-300/25 bg-amber-300/5' : 'border-transparent bg-black/10'
                    }`}
                  >
                    <span className="w-9 text-xs text-paper/35">{line.label}爻</span>
                    <VisualLine line={line} />
                    <span className={`ml-auto hidden text-xs sm:block ${d.cls}`}>{d.desc}</span>
                    <span className="text-xs text-paper/30">{line.coinResult.map(c => COIN_FACE[c as 0 | 1].mark).join(' ')}</span>
                  </motion.div>
                );
              })}
              {Array.from({ length: 6 - lines.length }).map((_, i) => {
                const label = LABELS[5 - lines.length - i];
                return (
                  <div key={`empty-${i}`} className="flex items-center gap-3 rounded-lg border border-dashed border-paper/5 px-3 py-2 text-paper/12">
                    <span className="w-9 text-xs">{label}爻</span>
                    <span className="min-w-[120px] font-mono">━　━</span>
                    <span className="text-xs">待摇</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={phase === 'done' ? () => setPhase('mode') : onBack} className="btn-secondary flex-1">
              {phase === 'done' ? '重选方式' : '返回'}
            </button>
            {canComplete ? (
              <button onClick={() => onComplete(lines.map(l => l.value))} className="btn-primary flex-1">
                起卦完成，解读卦象
              </button>
            ) : mode === 'manual' ? (
              <button
                onClick={() => performToss()}
                disabled={phase !== 'ready'}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                摇第 {lines.length + 1} 爻
              </button>
            ) : (
              <button
                onClick={() => setPhase('mode')}
                disabled={phase === 'tossing'}
                className="btn-secondary flex-1 disabled:opacity-50"
              >
                暂停重选
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
