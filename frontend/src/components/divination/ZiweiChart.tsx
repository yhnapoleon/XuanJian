import React from 'react';

interface Palace {
  name: string;
  tg: string;
  dz: string;
  main_stars: string[];
  aux_stars: string[];
  sihua: { star: string; type: string }[];
}

interface Props {
  palaces: Palace[];
  mingGong: { tg: string; dz: string; nayin: string; ju_shu: number };
  sihua: Record<string, { type: string; star: string }>;
  birth: Record<string, any>;
}

// 地支→宫位位置映射（传统紫微斗数盘：四角定位）
const DZ_MAP: Record<string, number> = {
  '巳': 0, '午': 1, '未': 2, '申': 3,
  '辰': 4,                     '酉': 5,
  '卯': 6,                     '戌': 7,
  '寅': 8, '丑': 9, '子': 10, '亥': 11,
};

// 星曜颜色：庙(金)→旺(橙)→利(绿)→陷(红)
const STAR_COLORS: Record<string, string> = {
  '紫微': 'text-purple-300',
  '天府': 'text-amber-200',
  '太阴': 'text-blue-200',
  '太阳': 'text-orange-300',
  '武曲': 'text-yellow-300',
  '天同': 'text-teal-200',
  '廉贞': 'text-pink-300',
  '贪狼': 'text-red-300',
  '巨门': 'text-slate-300',
  '天相': 'text-cyan-200',
  '天梁': 'text-green-300',
  '七杀': 'text-rose-400',
  '破军': 'text-fuchsia-300',
  '天机': 'text-emerald-300',
};

const SIHUA_MARK: Record<string, string> = {
  '禄': '🔴',
  '权': '🔵',
  '科': '🟢',
  '忌': '⚫',
};

// 四化颜色
const SIHUA_COLOR: Record<string, string> = {
  '禄': '#f87171',
  '权': '#60a5fa',
  '科': '#4ade80',
  '忌': '#6b7280',
};

export default function ZiweiChart({ palaces, mingGong, sihua, birth }: Props) {
  // 按地支排列
  const sorted = new Array(12).fill(null);
  palaces.forEach(pal => {
    const idx = DZ_MAP[pal.dz];
    if (idx !== undefined) sorted[idx] = pal;
  });

  const renderCell = (pal: Palace | null, idx: number) => {
    if (!pal) return <div key={idx} className="bg-transparent" />;

    const isMingGong = pal.name === '命宫';
    const hasSihua = pal.sihua.length > 0;

    return (
      <div key={idx}
        className={`relative p-1 rounded border min-h-[90px] overflow-hidden transition-all
          ${isMingGong
            ? 'bg-amber-950/60 border-amber-500 shadow-inner shadow-amber-900/50'
            : 'bg-amber-950/20 border-amber-700/20 hover:border-amber-600/40'
          }`}>
        {/* 宫名 + 干支 */}
        <div className="flex items-center justify-between mb-0.5">
          <span className={`text-[10px] font-bold ${isMingGong ? 'text-amber-200' : 'text-amber-300'}`}>
            {pal.name}
          </span>
          <span className="text-[9px] text-amber-500/60">{pal.tg}{pal.dz}</span>
        </div>

        {/* 主星 */}
        <div className="flex flex-wrap gap-0.5 mb-0.5">
          {pal.main_stars.map(star => {
            const hua = pal.sihua.find(h => h.star === star);
            const colorClass = STAR_COLORS[star] || 'text-amber-200';
            return (
              <span key={star} className={`text-[10px] ${colorClass} font-medium leading-tight`}>
                {star}
                {hua && (
                  <span className="ml-0.5" style={{ color: SIHUA_COLOR[hua.type], fontSize: '8px' }}>
                    {'·' + hua.type}
                  </span>
                )}
              </span>
            );
          })}
          {pal.main_stars.length === 0 && (
            <span className="text-[9px] text-amber-700/40">—</span>
          )}
        </div>

        {/* 辅星 */}
        {pal.aux_stars.length > 0 && (
          <div className="flex flex-wrap gap-0.5">
            {pal.aux_stars.map(star => {
              const isLucky = ['文昌','文曲','左辅','右弼','天魁','天钺','禄存','天马'].includes(star);
              const isBad = ['擎羊','陀罗','火星','铃星','地空','地劫'].includes(star);
              return (
                <span key={star}
                  className={`text-[8px] leading-tight ${
                    isLucky ? 'text-emerald-400/80' : isBad ? 'text-red-400/70' : 'text-amber-400/60'
                  }`}>
                  {star}
                </span>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-[480px] mx-auto">
      {/* 标题 */}
      <div className="text-center mb-2">
        <h3 className="text-lg text-amber-200 font-bold">紫微斗数星盘</h3>
        <p className="text-xs text-amber-400/60">
          命宫「{mingGong.tg}{mingGong.dz}」· {mingGong.nayin}{mingGong.ju_shu}局 · 身宫「{mingGong.tg}{mingGong.shen_gong_dz || ''}」
        </p>
        <p className="text-[10px] text-amber-500/40 mt-0.5">
          {birth.year_gan}{birth.year_zhi}年 农历{birth.lunar_month}月{birth.lunar_day}日 {birth.hour_zhi}时
        </p>
      </div>

      {/* 星盘网格：4×4，中心2×2为太极区 */}
      <div className="grid grid-cols-4 gap-1.5">
        {/* 行1：巳午未申 */}
        {[0,1,2,3].map(i => renderCell(sorted[i], i))}
        {/* 行2：辰 [中心左] [中心右] 酉 */}
        {renderCell(sorted[4], 4)}
        <div className="col-span-2 row-span-2 flex flex-col items-center justify-center bg-amber-950/10 rounded border border-amber-700/20 min-h-[180px]">
          {/* 太极 + 命宫信息 */}
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-2 rounded-full bg-gradient-to-br from-amber-700/30 via-amber-900/40 to-amber-700/30 border-2 border-amber-500/40 flex items-center justify-center">
              <span className="text-2xl">☯️</span>
            </div>
            <div className="text-amber-300 font-bold text-sm">{mingGong.tg}{mingGong.dz}</div>
            <div className="text-amber-500/50 text-[10px]">{mingGong.nayin}{mingGong.ju_shu}局</div>

            {/* 四化总览 */}
            {Object.keys(sihua).length > 0 && (
              <div className="mt-2 space-y-0.5">
                {Object.entries(sihua).map(([star, info]) => (
                  <div key={star} className="text-[10px] text-amber-300/70">
                    {star}
                    <span className="ml-1" style={{ color: SIHUA_COLOR[info.type] }}>
                      化{info.type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {renderCell(sorted[5], 5)}
        {/* 行3：卯 [同中心] [同中心] 戌 */}
        {renderCell(sorted[6], 6)}
        {renderCell(sorted[7], 7)}
        {/* 行4：寅丑子亥 */}
        {[8,9,10,11].map(i => renderCell(sorted[i], i))}
      </div>

      {/* 大限 */}
      <div className="mt-3 text-center">
        <span className="text-[10px] text-amber-400/50">
          起运 {mingGong.ju_shu} 岁 · 命宫「{mingGong.tg}{mingGong.dz}」
        </span>
      </div>
    </div>
  );
}
