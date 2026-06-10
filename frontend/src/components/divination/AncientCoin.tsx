// 外圆内方古铜钱 SVG 图标
interface Props {
  size?: number;
  className?: string;
}

export default function AncientCoin({ size = 18, className = '' }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      className={className}
      style={{ display: 'inline-block', verticalAlign: 'middle' }}
    >
      {/* 外圆 */}
      <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="2.5" />
      {/* 方孔 */}
      <rect x="10" y="10" width="16" height="16" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      {/* 上下篆刻装饰 */}
      <line x1="18" y1="2" x2="18" y2="8" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
      <line x1="18" y1="28" x2="18" y2="34" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
      <line x1="2" y1="18" x2="8" y2="18" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
      <line x1="28" y1="18" x2="34" y2="18" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
    </svg>
  );
}
