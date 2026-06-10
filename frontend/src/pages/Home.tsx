import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useDivination } from '../hooks/useDivination';

export default function Home() {
  const navigate = useNavigate();
  const { checkConnection } = useDivination();
  const [backedOk, setBackedOk] = useState<boolean | null>(null);

  useEffect(() => {
    checkConnection().then(setBackedOk);
    const iv = setInterval(() => checkConnection().then(setBackedOk), 5000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-7.5rem)] p-8 text-center">
      {/* Title */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
      >
        <h1 className="text-5xl gold-text font-bold mb-4">玄 鉴</h1>
        <p className="text-paper/50 text-lg mb-2">以易为镜，照见本心</p>
        <p className="text-paper/30 text-sm">AI 易经占卜 · 梅花易数 · 六爻纳甲</p>
      </motion.div>

      {/* Bagua Circle */}
      <motion.div
        className="my-10 w-48 h-48 relative"
        initial={{ opacity: 0, rotate: -30 }}
        animate={{ opacity: 1, rotate: 0 }}
        transition={{ delay: 0.3, duration: 1 }}
      >
        <svg viewBox="0 0 200 200" className="w-full h-full">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#c9a96e44" strokeWidth="1" />
          <circle cx="100" cy="100" r="80" fill="none" stroke="#c9a96e22" strokeWidth="0.5" />
          {/* 八卦符号 */}
          {['☰', '☱', '☲', '☳', '☴', '☵', '☶', '☷'].map((sym, i) => {
            const angle = (i * 45 - 90) * (Math.PI / 180);
            const r = 60;
            const x = 100 + r * Math.cos(angle) - 10;
            const y = 100 + r * Math.sin(angle) + 6;
            return (
              <text
                key={i}
                x={x} y={y}
                fill="#c9a96e88"
                fontSize="16"
                textAnchor="middle"
              >
                {sym}
              </text>
            );
          })}
          {/* 阴阳鱼 */}
          <circle cx="100" cy="100" r="30" fill="none" stroke="#c9a96e" strokeWidth="1.5" />
          <path d="M 100 70 A 15 15 0 0 1 100 100 A 15 15 0 0 0 100 130 A 30 30 0 1 1 100 70" fill="#c9a96e33" />
          <circle cx="100" cy="85" r="4" fill="#c9a96e" />
          <circle cx="100" cy="115" r="4" fill="#0a0a14" />
        </svg>
      </motion.div>

      {/* CTA Button */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.5 }}
        className="flex flex-col items-center gap-3"
      >
        <button
          onClick={() => navigate('/divination')}
          className="btn-primary text-lg px-10 py-4 animate-pulse-gold"
        >
          开始占卜
        </button>
        {/* Backend status */}
        <div className={`text-xs flex items-center gap-1.5 ${backedOk === null ? 'text-paper/20' : backedOk ? 'text-green-500/60' : 'text-red-400/60'}`}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${backedOk === null ? 'bg-paper/20' : backedOk ? 'bg-green-500' : 'bg-red-400'}`} />
          {backedOk === null ? '检测连接中...' : backedOk ? '后端已连接' : '后端未连接 - 请重启应用'}
        </div>
      </motion.div>

      {/* Quote */}
      <motion.p
        className="mt-8 text-paper/30 text-xs italic max-w-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
      >
        「易无思也，无为也，寂然不动，感而遂通天下之故。」
        <br />
        ——《周易·系辞》
      </motion.p>
    </div>
  );
}
