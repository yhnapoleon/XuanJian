interface LingqianResult {
  qian_no?: number | null;
  gua_name: string;
  gua_ci: string;
  tuan_zhuan: string;
  da_xiang: string;
  shang_gua: string;
  xia_gua: string;
  yao_line: string | null;
  yao_ci: string;
  yao_xiang: string;
  wangbi_zhu: string;
  zhuxi_zhu: string;
}

export default function LingqianDisplay({ result }: { result: LingqianResult }) {
  return (
    <div className="p-4 sm:p-6">
      <div className="overflow-hidden rounded-2xl border border-amber-300/20 bg-[radial-gradient(circle_at_50%_0%,rgba(245,191,94,0.16),transparent_34%),linear-gradient(180deg,rgba(18,16,28,0.98),rgba(8,9,18,0.99))]">
        <div className="relative px-5 py-6 text-center">
          <div className="absolute inset-x-8 top-5 h-px bg-gradient-to-r from-transparent via-amber-200/30 to-transparent" />
          <div className="mx-auto mb-4 flex h-24 w-16 items-center justify-center rounded-b-2xl rounded-t-sm border border-amber-200/35 bg-[linear-gradient(180deg,#d9b96d,#8a5a30)] shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
            <div className="writing-vertical text-sm font-bold text-[#2b1b12]">
              {result.qian_no ? `第${result.qian_no}签` : '灵签'}
            </div>
          </div>
          <h2 className="text-2xl font-bold gold-text">{result.gua_name}</h2>
          <p className="mt-1 text-xs text-paper/35">上{result.shang_gua}下{result.xia_gua}</p>
        </div>

        <div className="grid gap-3 px-4 pb-5 sm:px-5">
          <section className="rounded-xl border border-gold/15 bg-black/20 p-4">
            <div className="mb-2 text-xs font-bold text-gold/80">卦辞</div>
            <p className="font-serif text-lg leading-relaxed tracking-wider text-paper">{result.gua_ci}</p>
          </section>

          {result.yao_line && (
            <section className="rounded-xl border border-amber-300/25 bg-amber-300/5 p-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-gold/80">爻辞</span>
                <span className="rounded-full border border-amber-200/25 px-2 py-0.5 text-xs text-amber-200/80">{result.yao_line}</span>
              </div>
              <p className="font-serif text-base leading-relaxed tracking-wider text-paper">{result.yao_ci}</p>
              {result.yao_xiang && <p className="mt-2 text-xs leading-relaxed text-paper/45">{result.yao_xiang}</p>}
            </section>
          )}

          {result.da_xiang && (
            <section className="rounded-xl border border-paper/10 bg-black/15 p-4">
              <div className="mb-2 text-xs font-bold text-gold/70">大象</div>
              <p className="text-sm leading-relaxed text-paper/75">{result.da_xiang}</p>
            </section>
          )}

          {result.tuan_zhuan && (
            <details className="rounded-xl border border-paper/10 bg-black/15 p-4">
              <summary className="cursor-pointer text-xs font-bold text-gold/70">彖传</summary>
              <p className="mt-2 text-sm leading-relaxed text-paper/65">{result.tuan_zhuan}</p>
            </details>
          )}

          {(result.wangbi_zhu || result.zhuxi_zhu) && (
            <details className="rounded-xl border border-paper/10 bg-black/15 p-4">
              <summary className="cursor-pointer text-xs font-bold text-gold/70">注解</summary>
              {result.wangbi_zhu && <p className="mt-2 text-xs leading-relaxed text-paper/55">{result.wangbi_zhu}</p>}
              {result.zhuxi_zhu && <p className="mt-2 text-xs leading-relaxed text-paper/45">{result.zhuxi_zhu}</p>}
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
