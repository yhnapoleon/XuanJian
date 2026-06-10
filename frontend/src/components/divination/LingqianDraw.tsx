import { useState } from 'react';
import { motion } from 'framer-motion';

interface Props {
  compact?: boolean;
  disabled?: boolean;
  onBack?: () => void;
  onComplete: (qianNo: number) => void;
}

const TUBE_SRC = '/assets/divination/lingqian-tube.png';

export default function LingqianDraw({ compact = false, disabled = false, onBack, onComplete }: Props) {
  const [phase, setPhase] = useState<'ready' | 'shaking' | 'drawn'>('ready');
  const [selectedNo, setSelectedNo] = useState<number | null>(null);

  const draw = () => {
    if (disabled || phase !== 'ready') return;
    const qianNo = Math.floor(Math.random() * 64) + 1;
    setSelectedNo(qianNo);
    setPhase('shaking');
    window.setTimeout(() => setPhase('drawn'), 1800);
    window.setTimeout(() => onComplete(qianNo), 3100);
  };

  const isActive = phase !== 'ready';

  return (
    <div className={`${compact ? 'p-4' : 'p-6'} flex justify-center`}>
      <div className={`relative w-full ${compact ? 'max-w-[420px]' : 'max-w-[560px]'} overflow-hidden rounded-2xl border border-amber-300/20 bg-[radial-gradient(circle_at_50%_8%,rgba(245,191,94,0.16),transparent_34%),linear-gradient(180deg,rgba(19,16,28,0.96),rgba(8,9,18,0.98))] ${compact ? 'px-4 py-5' : 'px-5 py-6'}`}>
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <div className="absolute left-1/2 top-8 h-36 w-36 -translate-x-1/2 rounded-full border border-amber-200/10" />
          <div className="absolute inset-x-8 top-16 h-px bg-gradient-to-r from-transparent via-amber-200/25 to-transparent" />
          <div className="absolute left-1/2 top-24 h-48 w-48 -translate-x-1/2 rounded-full bg-amber-300/10 blur-3xl" />
        </div>

        <div className="relative z-10 text-center">
          <div className="text-gold text-sm font-bold">灵签占辞</div>
          <p className="mt-1 text-xs text-paper/35">凝神默问，轻扣签筒，抽出此刻应你的那一签</p>
        </div>

        <div className={`${compact ? 'mt-5 h-[260px]' : 'mt-6 h-[360px]'} relative`}>
          <motion.div
            className={`absolute left-1/2 ${compact ? 'top-1 h-[238px] w-[196px]' : 'top-0 h-[330px] w-[270px]'} -translate-x-1/2 origin-[50%_82%]`}
            animate={
              phase === 'shaking'
                ? { rotate: [-2.5, 4, -5, 4.5, -2], x: [-3, 4, -4, 3, 0], y: [0, -2, 1, -1, 0] }
                : phase === 'drawn'
                ? { rotate: 0, x: 0, y: 4, scale: 0.98 }
                : { rotate: 0, x: 0, y: 0, scale: 1 }
            }
            transition={{ duration: 0.36, repeat: phase === 'shaking' ? 5 : 0, ease: 'easeInOut' }}
          >
            <img
              src={TUBE_SRC}
              alt=""
              className="h-full w-full object-contain drop-shadow-[0_24px_44px_rgba(0,0,0,0.42)]"
              draggable={false}
            />
            <motion.span
              className={`absolute left-1/2 ${compact ? 'top-[22px] h-[122px] w-8' : 'top-[34px] h-[168px] w-10'} z-10 -translate-x-1/2 origin-bottom rounded-t-full border border-amber-100/80 bg-[linear-gradient(180deg,#f2cb7a,#b97830)] shadow-[0_0_26px_rgba(246,202,112,0.32)]`}
              initial={{ opacity: 0, y: 42, rotate: -2 }}
              animate={
                isActive
                  ? {
                      opacity: 1,
                      y: phase === 'drawn' ? (compact ? -94 : -132) : [24, -12, 6],
                      rotate: phase === 'drawn' ? -9 : [-6, 7, -4],
                      scale: phase === 'drawn' ? 1.08 : 1,
                    }
                  : { opacity: 0, y: 42, rotate: -2 }
              }
              transition={{ duration: phase === 'drawn' ? 0.72 : 0.55, ease: 'easeOut' }}
            >
              <span className="absolute inset-x-1 top-2 h-9 rounded-t-full border border-[#6d3c17]/30" />
              <span className="writing-vertical absolute inset-0 flex items-center justify-center pt-5 text-[10px] font-bold text-[#4a260e]">
                {selectedNo ? `${selectedNo}` : ''}
              </span>
            </motion.span>
          </motion.div>

          <motion.div
            className="absolute left-1/2 bottom-0 w-[190px] -translate-x-1/2 rounded-xl border border-amber-200/25 bg-black/40 px-4 py-3 text-center backdrop-blur-sm"
            animate={phase === 'drawn' ? { opacity: 1, y: 0 } : { opacity: 0.55, y: 4 }}
          >
            <div className="text-xs text-paper/35">本次抽签</div>
            <div className="mt-1 text-2xl font-bold text-gold">
              {selectedNo ? `第 ${selectedNo} 签` : '未抽'}
            </div>
            <div className="mt-1 text-xs text-paper/30">
              {phase === 'ready' ? '点击签筒开始' : phase === 'shaking' ? '签筒轻摇，签意将出...' : '签已出筒，正在取辞...'}
            </div>
          </motion.div>
        </div>

        <div className="relative z-10 mt-4 flex gap-3">
          {onBack && (
            <button onClick={onBack} disabled={isActive || disabled} className="btn-secondary flex-1 disabled:opacity-40">
              返回
            </button>
          )}
          <button onClick={draw} disabled={isActive || disabled} className="btn-primary flex-1 disabled:opacity-50">
            {phase === 'ready' ? '抽取灵签' : phase === 'shaking' ? '抽签中...' : '取辞中...'}
          </button>
        </div>
      </div>
    </div>
  );
}
