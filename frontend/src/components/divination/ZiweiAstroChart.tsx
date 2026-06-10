import { useEffect, useRef, useState, useCallback } from 'react';

// 十二宫色盘 — 区分度高，深色底友好
const HOUSE_COLORS = [
  '#e74c3c', '#e67e22', '#f1c40f', '#2ecc71',
  '#1abc9c', '#3498db', '#9b59b6', '#e84393',
  '#00cec9', '#6c5ce7', '#fd79a8', '#fdcb6e',
];

// 十二地支 → 12点方位角度映射（以寅为0°，逆时针排列）
const DZ_ANGLE: Record<number, number> = {
  2: 0,    // 寅 → 右
  1: 30,   // 卯
  0: 60,   // 辰
  11: 90,  // 巳
  10: 120, // 午
  9: 150,  // 未
  8: 180,  // 申
  7: 210,  // 酉
  6: 240,  // 戌
  5: 270,  // 亥
  4: 300,  // 子
  3: 330,  // 丑
};

const DZ_NAMES = ['辰','卯','寅','丑','子','亥','戌','酉','申','未','午','巳'];

interface Palace {
  name: string;
  dz: string;
  dz_idx: number;
  order: number;
  tg: string;
  main_stars: string[];
  aux_stars: string[];
  sihua: { star: string; type: string }[];
}

interface SihuaInfo {
  [star: string]: { type: string; star: string; position: number | null };
}

interface Props {
  palaces: Palace[];
  mingGong: { tg: string; dz: string; nayin: string; ju_shu: number; shen_gong_dz: string };
  sihua: SihuaInfo;
  xingyaoMap: Record<string, { wx?: string; element?: string; domain: string; traits: string; miao_wang?: Record<string,string> }>;
  onContinue?: () => void;
  onCancel?: () => void;
}

interface StarDot {
  name: string;
  x: number;
  y: number;
  isSihua: string | null; // sihua type or null
  houseName: string;
}

export default function ZiweiAstroChart({ palaces, mingGong, sihua, xingyaoMap, onContinue, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tooltip, setTooltip] = useState<{ star: string; x: number; y: number; info: any } | null>(null);
  const starDotsRef = useRef<StarDot[]>([]);

  const findStarInfo = useCallback((starName: string) => {
    return xingyaoMap[starName] || null;
  }, [xingyaoMap]);

  // Draw the chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const DPR = window.devicePixelRatio || 1;
    const W = 720;
    const H = 720;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = 'min(720px, 100%)';
    canvas.style.height = 'auto';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cx = W / 2;
    const cy = H / 2;
    const outerR = 330;
    const innerR = 72;
    const midR = outerR - 70; // where star dots go

    const dots: StarDot[] = [];

    ctx.clearRect(0, 0, W, H);

    // Background
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerR + 80);
    bg.addColorStop(0, '#111632');
    bg.addColorStop(0.45, '#070b1a');
    bg.addColorStop(1, '#02040b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle starfield
    ctx.save();
    for (let i = 0; i < 110; i++) {
      const sx = (i * 97) % W;
      const sy = (i * 53) % H;
      const sr = 0.6 + ((i * 17) % 10) / 12;
      ctx.globalAlpha = 0.18 + ((i * 31) % 50) / 100;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fillStyle = '#eef7ff';
      ctx.fill();
    }
    ctx.restore();

    // Outer ring
    ctx.strokeStyle = '#f1cf83';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#f1cf8366';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Inner ring
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Draw 12 house sectors
    palaces.forEach((p, i) => {
      const baseAngleDeg = DZ_ANGLE[p.dz_idx] ?? 0;
      const startAngle = (baseAngleDeg - 15) * Math.PI / 180 - Math.PI / 2;
      const endAngle = (baseAngleDeg + 15) * Math.PI / 180 - Math.PI / 2;

      // Sector fill
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = HOUSE_COLORS[i] + '0d'; // restrained transparent
      ctx.fill();

      // Sector border
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.closePath();
      ctx.strokeStyle = HOUSE_COLORS[i] + '66';
      ctx.lineWidth = 1;
      ctx.stroke();

      // House name at outer edge
      const midAngle = baseAngleDeg * Math.PI / 180 - Math.PI / 2;
      const labelX = cx + Math.cos(midAngle) * (outerR - 30);
      const labelY = cy + Math.sin(midAngle) * (outerR - 30);
      
      ctx.save();
      ctx.translate(labelX, labelY);
      ctx.fillStyle = HOUSE_COLORS[i];
      ctx.shadowColor = HOUSE_COLORS[i] + '99';
      ctx.shadowBlur = 12;
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.name, 0, 0);
      
      // TianGan + DiZhi below house name
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d9bf86aa';
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.fillText(p.tg + p.dz, 0, 16);
      ctx.restore();

      // Place star dots
      const starItems: { name: string; isSihua: string | null }[] = [];
      p.main_stars.forEach(s => starItems.push({ name: s, isSihua: sihua[s]?.type || null }));
      p.aux_stars.forEach(s => starItems.push({ name: s, isSihua: null }));

      const starR = midR;
      const n = starItems.length;
      const spreadAngle = 24 * Math.PI / 180; // spread within 24°
      
      starItems.forEach((star, j) => {
        let angle: number;
        if (n === 1) {
          angle = midAngle;
        } else {
          const t = j / (n - 1) - 0.5; // -0.5 to 0.5
          angle = midAngle + t * spreadAngle;
        }
        // Alternate slight radial offset for readability
        const rOff = j % 2 === 1 ? starR + 16 : starR - 8;
        const sx = cx + Math.cos(angle) * rOff;
        const sy = cy + Math.sin(angle) * rOff;

        dots.push({ name: star.name, x: sx, y: sy, isSihua: star.isSihua, houseName: p.name });

        // Star glow
        const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 16);
        if (star.isSihua) {
          glow.addColorStop(0, '#f1c40f');
          glow.addColorStop(0.5, star.isSihua === '忌' ? '#e74c3c88' : '#f1c40f44');
        } else {
          glow.addColorStop(0, HOUSE_COLORS[i]);
          glow.addColorStop(1, 'transparent');
        }
        ctx.beginPath();
        ctx.arc(sx, sy, 16, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        // Star dot
        ctx.beginPath();
        ctx.shadowColor = star.isSihua ? '#f3c25d' : HOUSE_COLORS[i];
        ctx.shadowBlur = star.isSihua ? 18 : 12;
        ctx.arc(sx, sy, star.isSihua ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = star.isSihua ? '#f39c12' : '#d4a853';
        ctx.fill();
        ctx.shadowBlur = 0;

        // Star name
        ctx.fillStyle = star.isSihua === '禄' ? '#2ecc71' : 
                        star.isSihua === '权' ? '#e74c3c' :
                        star.isSihua === '科' ? '#3498db' :
                        star.isSihua === '忌' ? '#e74c3c' : '#e0d5c0';
        ctx.font = `${star.isSihua ? 'bold ' : ''}11px "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tx = cx + Math.cos(angle) * (rOff + 18);
        const ty = cy + Math.sin(angle) * (rOff + 18);
        ctx.fillText(star.name, tx, ty);

        // Sihua badge
        if (star.isSihua) {
          ctx.fillStyle = '#f39c12';
          ctx.font = 'bold 8px "Microsoft YaHei", sans-serif';
          ctx.fillText('化' + star.isSihua, tx, ty + 13);
        }
      });
    });

    // Center — 太极 / 命宫
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 4, 0, Math.PI * 2);
    const cGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, innerR);
    cGlow.addColorStop(0, '#1d244d');
    cGlow.addColorStop(0.72, '#090d22');
    cGlow.addColorStop(1, '#02040b');
    ctx.fillStyle = cGlow;
    ctx.fill();

    // Taiji symbol
    ctx.fillStyle = '#d4a853';
    ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('☯', cx, cy - 8);
    ctx.font = '12px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#d4a85399';
    ctx.fillText('命宫 ' + mingGong.tg + mingGong.dz, cx, cy + 16);

    // 身宫 marker
    if (mingGong.shen_gong_dz) {
      ctx.fillStyle = '#e84393';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillText('身宫·' + mingGong.shen_gong_dz, cx, cy + 34);
    }

    // Legend
    ctx.fillStyle = '#888';
    ctx.font = '10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lx = 20, ly = H - 60;
    ctx.fillText('● 主星  ● 辅星  ● 四化星（禄权科忌）', lx, ly);
    ctx.fillText('点击星曜查看详解 | 点击星图继续', lx, ly + 18);

    starDotsRef.current = dots;
  }, [palaces, mingGong, sihua]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    // Check star dots
    for (const dot of starDotsRef.current) {
      const dx = mx - dot.x;
      const dy = my - dot.y;
      if (dx * dx + dy * dy < 18 * 18) {
        const info = findStarInfo(dot.name);
        setTooltip({
          star: dot.name,
          x: e.clientX,
          y: e.clientY,
          info: info ? { ...info, houseName: dot.houseName, isSihua: dot.isSihua } : null,
        });
        return;
      }
    }

    // Click elsewhere → close tooltip or continue
    if (tooltip) {
      setTooltip(null);
    } else if (onContinue) {
      onContinue();
    }
  }, [findStarInfo, tooltip, onContinue]);

  return (
    <div className="ziwei-astro-panel relative">
      <div className="text-center mb-2">
        <h3 className="text-gold text-lg font-bold">紫微星图</h3>
        <p className="text-paper/40 text-xs">星曜落宫 · 十二垣分野</p>
      </div>
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        style={{ maxWidth: '100%', cursor: 'pointer' }}
        className="ziwei-astro-canvas rounded-2xl"
      />
      
      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 bg-[#1a1a2e] border border-gold/40 rounded-xl p-4 shadow-2xl max-w-xs"
          style={{
            left: Math.min(tooltip.x + 12, window.innerWidth - 300),
            top: Math.min(tooltip.y + 12, window.innerHeight - 200),
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <span className="text-gold font-bold text-base">{tooltip.star}</span>
            {tooltip.info?.isSihua && (
              <span className={`text-xs px-1.5 py-0.5 rounded ${
                tooltip.info.isSihua === '忌' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'
              }`}>
                化{tooltip.info.isSihua}
              </span>
            )}
            <span className="text-paper/30 text-xs">{tooltip.info?.houseName}</span>
          </div>
          {tooltip.info ? (
            <div className="text-paper/70 text-xs space-y-1.5">
              {tooltip.info.wx && <p><span className="text-paper/40">五行：</span>{tooltip.info.wx}</p>}
              {tooltip.info.element && <p><span className="text-paper/40">属性：</span>{tooltip.info.element}</p>}
              <p><span className="text-paper/40">司掌：</span>{tooltip.info.domain}</p>
              <p className="text-paper/50 leading-relaxed">{tooltip.info.traits}</p>
            </div>
          ) : (
            <p className="text-paper/40 text-xs">暂无详细解释数据</p>
          )}
          <button
            onClick={() => setTooltip(null)}
            className="mt-2 text-xs text-gold/50 hover:text-gold transition-colors"
          >
            关闭 ✕
          </button>
        </div>
      )}

      {onContinue && !tooltip && (
        <div className="ziwei-astro-actions">
          <button onClick={onContinue} className="btn-primary px-6 py-2 text-sm rounded-xl">
            发送给爻光解读
          </button>
          {onCancel && (
            <button onClick={onCancel} className="ziwei-astro-actions__cancel">
              放弃排盘
            </button>
          )}
        </div>
      )}
    </div>
  );
}
