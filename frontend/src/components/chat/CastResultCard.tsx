import HexagramDisplay from '../divination/HexagramDisplay';
import BaziDisplay from '../divination/BaziDisplay';
import LingqianDisplay from '../divination/LingqianDisplay';
import LiuyaoDisplay from '../divination/LiuyaoDisplay';
import ZiweiDisplay from '../divination/ZiweiDisplay';
import AncientCoin from '../divination/AncientCoin';
import QiongguanArray from './QiongguanArray';
import type { CastEntry } from '../../stores/chatStore';

interface Props {
  cast: CastEntry;
  compact?: boolean;
}

export default function CastResultCard({ cast, compact }: Props) {
  const { method, result } = cast;

  const wrapperClass = compact
    ? 'text-xs space-y-2'
    : 'cast-result-card card space-y-4 border border-gold/30 rounded-2xl bg-[#1a1a2e] p-4 my-3';

  return (
    <div className={wrapperClass}>
      {/* 方法标签 */}
      <div className="flex items-center gap-2 text-gold/60 text-xs relative z-10">
        {!compact && (
          <div className="absolute -right-1 -top-2 opacity-55">
            <QiongguanArray compact method={method} />
          </div>
        )}
        <span className={`px-2 py-0.5 rounded-full text-[10px] ${
          method === 'bazi' ? 'bg-blue-500/10 text-blue-300' :
          method === 'ziwei' ? 'bg-purple-500/10 text-purple-300' :
          method === 'liuyao' ? 'bg-purple-500/10 text-purple-300' :
          method === 'lingqian' ? 'bg-amber-500/10 text-amber-300' :
          'bg-green-500/10 text-green-300'
        }`}>
          {method === 'meihua' ? '🌺 梅花' :
           method === 'liuyao' ? <span className="text-purple-300"><AncientCoin size={14} className="mr-1" />六爻</span> :
           method === 'bazi' ? '📜 八字' :
           method === 'ziwei' ? '🔮 紫微' : '🎋 灵签'}
        </span>
        <span className="text-paper/30">{new Date(cast.timestamp).toLocaleString('zh-CN')}</span>
      </div>

      {/* 结果体 */}
      {method === 'meihua' && result.hexagram && (
        <HexagramDisplay hexagram={result.hexagram} />
      )}

      {method === 'liuyao' && result.hexagram && (
        <LiuyaoDisplay
          ben_gua={result.hexagram.ben_gua}
          bian_gua={result.hexagram.bian_gua}
          moving_lines={result.hexagram.moving_lines || result.hexagram.dong_yao || []}
          zhuanggua={result.hexagram.zhuanggua}
          ri_gan={result.hexagram.ri_gan}
          ri_zhi={result.hexagram.ri_zhi}
          yue_zhi={result.hexagram.yue_zhi}
        />
      )}

      {method === 'bazi' && result.hexagram && (
        <BaziDisplay result={result.hexagram} />
      )}

      {method === 'ziwei' && result.hexagram && (
        <ZiweiDisplay data={result.hexagram} />
      )}

      {method === 'lingqian' && result.hexagram && (
        <LingqianDisplay result={result.hexagram} />
      )}

      {/* 空结果 */}
      {!result?.hexagram && method !== 'bazi' && method !== 'lingqian' && (
        <p className="text-paper/30 text-sm">卦象数据缺失</p>
      )}
      {method === 'bazi' && !result?.hexagram?.ri_zhu && (
        <p className="text-paper/30 text-sm">八字数据缺失</p>
      )}
      {method === 'lingqian' && !result?.hexagram && (
        <p className="text-paper/30 text-sm">签文数据缺失</p>
      )}
    </div>
  );
}
