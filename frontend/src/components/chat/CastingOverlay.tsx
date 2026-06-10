import { useEffect, useState } from 'react';
import AncientCoin from '../divination/AncientCoin';

const CAST_PHRASES = [
  '铜钱翻转，天机暗藏…',
  '卦爻交错，穷观运转…',
  '万象归宗，气运流转…',
  '太虚之中，心念为引…',
];

const METHOD_ICONS: Record<string, React.ReactNode> = {
  meihua: '🌺',
  liuyao: <AncientCoin size={20} />,
  bazi: '📜',
  lingqian: '🎋',
};

interface Props {
  method: string;
  onComplete?: () => void;
}

export default function CastingOverlay({ method, onComplete }: Props) {
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIdx(i => (i + 1) % CAST_PHRASES.length);
    }, 800);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="absolute inset-0 bg-[#0a0a1a]/95 flex flex-col items-center justify-center z-50">
      {/* 铜钱旋转 */}
      <div className="relative w-28 h-28 mb-8">
        <div className="w-28 h-28 rounded-full animate-[spin_2s_ease-in-out_infinite] flex items-center justify-center"
          style={{
            background: 'radial-gradient(circle, #d4a853 30%, #8b6914 70%)',
            border: '4px solid #6b4f12',
            boxShadow: '0 0 40px rgba(212,168,83,0.3)',
          }}>
          <div className="w-10 h-10 rounded-sm bg-[#0a0a1a]/80 flex items-center justify-center font-bold text-2xl text-gold">
            {METHOD_ICONS[method] || '🔮'}
          </div>
        </div>
        {/* 光环脉冲 */}
        <div className="absolute inset-0 rounded-full border-2 border-gold/30 animate-ping" />
        <div className="absolute -inset-4 rounded-full border border-gold/10 animate-[ping_1.5s_ease-in-out_infinite]" />
      </div>

      {/* 转动的文字 */}
      <p className="text-gold/80 text-lg font-bold animate-[pulse_0.8s_ease-in-out_infinite]">
        {CAST_PHRASES[phraseIdx]}
      </p>

      <p className="text-paper/20 text-sm mt-8 font-serif">
        {method === 'meihua' && '「易无思也，无为也，寂然不动，感而遂通」'}
        {method === 'liuyao' && '「纳甲推象，六兽生克，天机尽在爻中」'}
        {method === 'bazi' && '「四柱排定，五行流转，命局自现」'}
        {method === 'lingqian' && '「心有所感，签有所应，古人之智为你指路」'}
      </p>
    </div>
  );
}
