const WUXING_COLORS: Record<string, string> = {
  '木': 'text-emerald-400', '火': 'text-red-400', '土': 'text-amber-400',
  '金': 'text-yellow-300', '水': 'text-blue-400',
};
const WUXING_BG: Record<string, string> = {
  '木': 'bg-emerald-400/10', '火': 'bg-red-400/10', '土': 'bg-amber-400/10',
  '金': 'bg-yellow-300/10', '水': 'bg-blue-400/10',
};

interface Pillar { name: string; gan: string; zhi: string; shishen: string; zhi_shishen: string; }
interface DayunStep { age: string; gan: string; zhi: string; }
interface Dayun { start_age: number; direction: string; steps: DayunStep[]; }

interface BaziResult {
  birth: string;
  gender: string;
  ri_zhu: string;
  ri_zhu_wx: string;
  ri_zhu_yy: string;
  shengxiao: string;
  solar_adjusted: string;
  solar_note: string;
  pillars: Pillar[];
  year_pillar: { gan: string; zhi: string; nayin: string };
  day_pillar: { gan: string; zhi: string; nayin: string };
  wuxing: Record<string, number>;
  dayun: Dayun;
  shensha: string[];
  summary: string;
}

function WuxingBar({ counts }: { counts: Record<string, number> }) {
  return (
    <div className="space-y-1.5">
      {Object.entries(counts).map(([wx, count]) => (
        <div key={wx} className="flex items-center gap-2 text-xs">
          <span className={`w-4 ${WUXING_COLORS[wx] || 'text-paper/30'}`}>{wx}</span>
          <div className="flex-1 h-2 rounded-full bg-ink-border overflow-hidden">
            <div className={`h-full rounded-full ${WUXING_BG[wx] || ''}`}
              style={{ width: `${Math.min(100, (count / 10) * 100)}%`, minWidth: count > 0 ? '2px' : '0' }} />
          </div>
          <span className="text-paper/40 w-3">{count}</span>
        </div>
      ))}
    </div>
  );
}

export default function BaziDisplay({ result }: { result: BaziResult }) {
  const shishenColor = (shishen: string) => {
    if (shishen === '日主') return 'text-gold';
    if (['正财', '偏财'].some(s => shishen.includes(s))) return 'text-emerald-400';
    if (['正官', '七杀'].some(s => shishen.includes(s))) return 'text-red-400';
    if (['正印', '偏印'].some(s => shishen.includes(s))) return 'text-blue-400';
    if (['食神', '伤官'].some(s => shishen.includes(s))) return 'text-amber-400';
    if (['比肩', '劫财'].some(s => shishen.includes(s))) return 'text-violet-400';
    return 'text-paper/60';
  };

  // 四柱按 时日月年 倒排（传统排法）
  const displayPillars = [...result.pillars].reverse();

  return (
    <div className="p-6 space-y-4">
      {/* 日主 */}
      <div className="text-center">
        <div className="text-gold/50 text-xs mb-1">日主</div>
        <div className={`text-5xl font-bold ${WUXING_COLORS[result.ri_zhu_wx] || 'text-paper'}`}>
          {result.ri_zhu}
        </div>
        <div className={`text-sm ${WUXING_COLORS[result.ri_zhu_wx] || 'text-paper'}`}>
          {result.ri_zhu_wx}{result.ri_zhu_yy}命 · 属{result.shengxiao}
        </div>
        <div className="text-paper/30 text-xs mt-1">
          {result.birth}
        </div>
        <div className="text-gold/40 text-xs">
          ⏱ {result.solar_note}（真太阳时 {result.solar_adjusted}）
        </div>
      </div>

      {/* 四柱表格 */}
      <div className="card overflow-hidden p-0">
        <table className="w-full text-center">
          <thead>
            <tr className="border-b border-ink-border text-gold text-xs">
              <th className="py-2">时柱</th>
              <th className="py-2">日柱</th>
              <th className="py-2">月柱</th>
              <th className="py-2">年柱</th>
            </tr>
          </thead>
          <tbody>
            {/* 天干 */}
            <tr>
              {displayPillars.map((p, i) => (
                <td key={`g-${i}`} className="py-2 text-xl font-bold text-paper">
                  {p.gan}
                </td>
              ))}
            </tr>
            {/* 地支 */}
            <tr>
              {displayPillars.map((p, i) => (
                <td key={`z-${i}`} className="pb-2 text-xl font-bold text-paper/70">
                  {p.zhi}
                </td>
              ))}
            </tr>
            {/* 十神（天干） */}
            <tr className="border-t border-ink-border/30">
              {displayPillars.map((p, i) => (
                <td key={`ss-${i}`} className={`py-1.5 text-xs ${shishenColor(p.shishen)}`}>
                  {p.shishen}
                </td>
              ))}
            </tr>
            {/* 十神（地支） */}
            <tr>
              {displayPillars.map((p, i) => (
                <td key={`zs-${i}`} className="pb-2 text-xs text-paper/40">
                  {p.zhi_shishen}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* 纳音 + 神煞 */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-paper/40">纳音：</span>
        <span className="badge">{result.year_pillar.nayin}</span>
        <span className="badge">{result.day_pillar.nayin}</span>
        {result.shensha.map(s => (
          <span key={s} className="badge badge-gold">{s}</span>
        ))}
      </div>

      {/* 五行分布 */}
      <div className="card">
        <h3 className="text-gold font-bold text-sm mb-3">五行分布</h3>
        <WuxingBar counts={result.wuxing} />
      </div>

      {/* 大运 */}
      {result.dayun && (
        <div className="card">
          <h3 className="text-gold font-bold text-sm mb-2">
            大运排盘
            <span className="text-paper/40 text-xs ml-2">
              {result.dayun.start_age}岁起运 · {result.dayun.direction}
            </span>
          </h3>
          <div className="grid grid-cols-4 gap-2">
            {result.dayun.steps.map((step, i) => (
              <div key={i} className="text-center p-2 rounded bg-ink-border/20">
                <div className="text-paper/30 text-xs mb-1">{step.age}岁</div>
                <div className="text-paper font-bold">{step.gan}{step.zhi}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 命理概要 */}
      <div className="card">
        <h3 className="text-gold font-bold text-sm mb-2">命理概要</h3>
        <p className="text-paper/70 text-sm leading-relaxed">{result.summary}</p>
      </div>
    </div>
  );
}
