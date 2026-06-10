import React, { useMemo } from 'react';
import ZiweiChart from './ZiweiChart';

interface Props {
  data: Record<string, any>;
}

// 星辰解读短语
const STAR_QUICK: Record<string, string> = {
  '紫微': '帝王气度，贵气天成',
  '天机': '机敏善谋，思虑周密',
  '太阳': '光明磊落，热情慷慨',
  '武曲': '刚毅果断，财帛有方',
  '天同': '福泽深厚，温和知足',
  '廉贞': '原则性强，执着认真',
  '天府': '稳重包容，理财有度',
  '太阴': '温柔细腻，善解人意',
  '贪狼': '多才多艺，欲望充沛',
  '巨门': '善辩缜密，口舌多思',
  '天相': '公正辅佐，服务周到',
  '天梁': '慈悲长寿，乐于助人',
  '七杀': '刚强威猛，开拓无畏',
  '破军': '破旧立新，敢作敢为',
};

export default function ZiweiDisplay({ data }: Props) {
  const mingPalace = useMemo(() => {
    return data.palaces?.find((p: any) => p.name === '命宫');
  }, [data]);

  const luckyScore = useMemo(() => {
    if (!mingPalace) return 0;
    const luckyStars = ['文昌','文曲','左辅','右弼','天魁','天钺','禄存','天马','紫微','天府','天同','天梁'];
    const mainSet = new Set(mingPalace.main_stars || []);
    const auxSet = new Set(mingPalace.aux_stars || []);
    let score = 0;
    luckyStars.forEach(s => { if (mainSet.has(s)) score += 3; if (auxSet.has(s)) score += 1; });
    return Math.min(score, 20);
  }, [mingPalace]);

  // 使用后端计算的格局
  const patterns: string[] = useMemo(() => {
    return data.patterns || [];
  }, [data]);

  // 使用后端计算的文华分析
  const wenhua = useMemo(() => {
    return data.wenhua || { score: 0, level: '', level_desc: '', breakdown: {}, detail: [] };
  }, [data]);

  return (
    <div className="space-y-4 max-w-[500px] mx-auto px-1">
      {/* 星盘 */}
      <ZiweiChart
        palaces={data.palaces || []}
        mingGong={data.ming_gong || {}}
        sihua={data.sihua || {}}
        birth={data.birth || {}}
      />

      {/* 概要卡片 */}
      <div className="bg-amber-950/30 border border-amber-700/20 rounded p-3 space-y-2">
        {/* 命宫解读 */}
        <div>
          <h4 className="text-sm font-bold text-amber-300 mb-1">命宫解读</h4>
          <p className="text-xs text-amber-200/80 leading-relaxed">
            {mingPalace?.main_stars?.length
              ? mingPalace.main_stars.map((s: string) => `${s}：${STAR_QUICK[s] || '——'}`).join('；')
              : '命宫无主星，借对宫（迁移宫）之星曜参考'}
          </p>
        </div>

        {/* 文华指数 */}
        {wenhua.score > 0 && (
          <div>
            <h4 className="text-sm font-bold text-amber-300 mb-1">
              📜 文华分析
              <span className={`ml-2 text-xs px-2 py-0.5 rounded ${
                wenhua.score >= 60 ? 'bg-yellow-600/40 text-yellow-300' :
                wenhua.score >= 40 ? 'bg-amber-700/30 text-amber-300' :
                wenhua.score >= 20 ? 'bg-amber-800/30 text-amber-400' :
                'bg-gray-700/30 text-gray-400'
              }`}>{wenhua.level}</span>
            </h4>
            {/* 总分进度条 */}
            <div className="flex items-center gap-2 mb-2">
              <div className="flex-1 h-3 bg-amber-950/50 rounded overflow-hidden">
                <div
                  className={`h-full rounded transition-all duration-1000 ${
                    wenhua.score >= 60 ? 'bg-gradient-to-r from-yellow-500 to-amber-400' :
                    wenhua.score >= 40 ? 'bg-gradient-to-r from-amber-600 to-yellow-600' :
                    wenhua.score >= 20 ? 'bg-gradient-to-r from-amber-700 to-amber-500' :
                    'bg-gray-600'
                  }`}
                  style={{ width: `${wenhua.score}%` }} />
              </div>
              <span className="text-sm font-bold text-amber-300">{wenhua.score}<span className="text-xs text-amber-500">/100</span></span>
            </div>
            <p className="text-xs text-amber-200/60 mb-2">{wenhua.level_desc}</p>

            {/* 趋势说明 */}
            {wenhua.trends && (wenhua.trends as Array<{text:string;dir:string}>).length > 0 && (
              <div className="bg-black/20 rounded p-2 space-y-0.5">
                {(wenhua.trends as Array<{text:string;dir:string}>).map((t, i) => (
                  <p key={i} className={`text-[11px] leading-relaxed ${
                    t.dir === 'pattern' ? 'text-yellow-300 font-medium' :
                    t.dir === 'combo' ? 'text-purple-300' :
                    t.dir === 'down' ? 'text-red-300/80' :
                    'text-amber-200/70'
                  }`}>{t.text}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 格局 */}
        {patterns.length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-amber-300 mb-1">格局</h4>
            <div className="flex flex-wrap gap-1">
              {patterns.map(p => (
                <span key={p} className="text-xs bg-amber-600/20 text-amber-300 px-2 py-0.5 rounded">{p}</span>
              ))}
            </div>
          </div>
        )}

        {/* 四化 */}
        {Object.keys(data.sihua || {}).length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-amber-300 mb-1">四化概要</h4>
            <div className="space-y-0.5">
              {Object.entries(data.sihua as Record<string, any>).map(([star, info]) => (
                <div key={star} className="text-xs text-amber-200/70 flex justify-between">
                  <span>{star} 化{info.type}</span>
                  <span className="text-amber-400/50">
                    {info.type === '禄' ? '财禄丰盈' : info.type === '权' ? '权势显赫' : info.type === '科' ? '名望声誉' : '波折阻碍'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 八字信息 */}
        {data.bazi_pillars && (
          <div>
            <h4 className="text-sm font-bold text-amber-300 mb-1">四柱八字</h4>
            <div className="grid grid-cols-4 gap-1 text-center">
              {['year','month','day','hour'].map(k => {
                const p = data.bazi_pillars[k];
                if (!p || typeof p !== 'object') return null;
                return (
                  <div key={k} className="text-xs text-amber-200/60">
                    <span className="text-amber-500/40 block text-[10px]">{k === 'year' ? '年' : k === 'month' ? '月' : k === 'day' ? '日' : '时'}</span>
                    {p.gan}{p.zhi}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
