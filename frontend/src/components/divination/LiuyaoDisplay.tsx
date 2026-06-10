interface ZhuangguaLine {
  position: number;
  name: string;
  gan: string;
  zhi: string;
  value: number;
  is_dong: boolean;
  liuqin: string;
  liushou: string;
  is_shi: boolean;
  is_ying: boolean;
  is_xunkong: boolean;
  is_yuepo: boolean;
  bian_zhi: string;
}

interface LiuyaoResult {
  method: string;
  ri_gan: string;
  ri_zhi: string;
  yue_zhi: string;
  moving_lines: number[];
  ben_gua: any;
  bian_gua: any;
  zhuanggua: {
    gong: string;
    gong_wx: string;
    shi_pos: number;
    ying_pos: number;
    xun_kong: string[];
    yue_po: string;
    liushou_order: string[];
    moving_lines: number[];
    yongshen: string[];
    lines: ZhuangguaLine[];
    summary: string;
  };
}

function lineSymbol(value: number, isDong: boolean) {
  if (value === 6) return '✕ ✕';
  if (value === 9) return '━━○';
  if (value === 7) return '━━━';
  return '━ ━';
}

function normalizeFallbackLines(benGua: any): ZhuangguaLine[] {
  const rawLines = Array.isArray(benGua?.lines) ? benGua.lines : [];
  return rawLines.map((line: any) => ({
    position: line.position,
    name: line.name || `${line.label || line.position}爻`,
    gan: line.gan || '',
    zhi: line.zhi || line.dizhi || '',
    value: line.value,
    is_dong: Boolean(line.is_dong ?? line.is_moving),
    liuqin: line.liuqin || '',
    liushou: line.liushou || '',
    is_shi: Boolean(line.is_shi),
    is_ying: Boolean(line.is_ying),
    is_xunkong: Boolean(line.is_xunkong),
    is_yuepo: Boolean(line.is_yuepo),
    bian_zhi: line.bian_zhi || '',
  }));
}

export default function LiuyaoDisplay({
  ben_gua, bian_gua, moving_lines, ri_gan, ri_zhi, yue_zhi, zhuanggua,
}: any) {
  const fallbackLines = normalizeFallbackLines(ben_gua);
  const zg = zhuanggua?.error && fallbackLines.length === 6
    ? {
        gong: ben_gua?.palace || '',
        gong_wx: ben_gua?.wx || '',
        shi_pos: ben_gua?.shi_pos,
        ying_pos: ben_gua?.ying_pos,
        xun_kong: [],
        yue_po: '',
        moving_lines: moving_lines || [],
        yongshen: [],
        lines: fallbackLines,
        summary: `后端完整装卦返回「${zhuanggua.error}」，已显示本卦基础装卦。请重启后端以使用完整 64 卦装卦。`,
      }
    : zhuanggua;

  if (!zg || !Array.isArray(zg.lines) || zg.lines.length !== 6) {
    return (
      <div className="p-6">
        <div className="card text-center text-paper/40 text-sm">
          装卦数据缺失，请重新起卦
        </div>
      </div>
    );
  }

  // 爻从初→上, 显示从下→上
  const displayLines = [...zg.lines];

  return (
    <div className="p-6 space-y-4">
      {/* 卦象标题 + 日辰月建 */}
      <div className="text-center">
        <div className="text-gold font-bold text-lg">
          {ben_gua?.name || ' '} {moving_lines?.length > 0 ? `→ ${bian_gua?.name || ''}` : ''}
        </div>
        <div className="text-paper/40 text-xs mt-1">
          {zg.gong}宫{zg.gong_wx} · 日辰{ri_gan}{ri_zhi} · 月建{yue_zhi}
        </div>
        <div className="text-paper/30 text-xs">
          旬空 {zg.xun_kong?.length ? zg.xun_kong.join('、') : '—'} · 月破 {zg.yue_po || '—'}
        </div>
      </div>

      {/* 爻线 */}
      <div className="card space-y-1 p-3">
        {displayLines.reverse().map((line: ZhuangguaLine, idx: number) => (
          <div key={idx}
            className={`flex items-center gap-2 p-2 rounded text-sm transition-colors ${
              line.is_dong ? 'bg-amber-400/5 border border-amber-400/20' :
              line.is_shi ? 'bg-gold/10 border border-gold/20' :
              'border border-transparent'
            }`}>
            {/* 六兽 */}
            <span className="text-paper/30 text-xs w-10">{line.liushou}</span>

            {/* 爻线符号 */}
            <span className={`text-lg w-12 text-center font-mono ${
              line.is_dong ? 'text-amber-400' : 'text-paper/70'
            }`}>
              {lineSymbol(line.value, line.is_dong)}
              {line.is_dong && <span className="text-paper/30 text-xs ml-1">→{line.bian_zhi}</span>}
            </span>

            {/* 六亲 */}
            <span className="text-paper/60 text-xs w-10">{line.liuqin}</span>

            {/* 纳甲 */}
            <span className="text-paper/40 text-xs w-12">{line.gan}{line.zhi || '—'}</span>

            {/* 世应 + 旬空月破标记 */}
            <span className="flex gap-1 ml-auto">
              {line.is_shi && <span className="badge badge-gold text-xs">世</span>}
              {line.is_ying && <span className="badge text-xs">应</span>}
              {line.is_xunkong && <span className="badge text-xs text-paper/30">空</span>}
              {line.is_yuepo && <span className="badge text-xs text-red-400/50">破</span>}
            </span>
          </div>
        ))}
      </div>

      {/* 用神 + 概要 */}
      <div className="card">
        <div className="text-xs space-y-1">
          <div>
            <span className="text-gold/70">用神建议：</span>
            <span className="text-paper/60">{zg.yongshen?.join('、') || '—'}</span>
          </div>
          <div>
            <span className="text-paper/40">{zg.summary}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
