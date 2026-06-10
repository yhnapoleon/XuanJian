# 玄鉴 v2.0 功能补全任务总结

**时间**：2026-05-22 11:19 ~ 12:00 GMT+8  
**目标**：补齐四种占卜方式的所有缺失输入参数与核心功能

## 完成清单

### #1 八字简批 — 真太阳时 + 大运 + 神煞 ✅
- 新建 `location.py`：36城市经纬度库，按地区分组
- 新建 `solar_time.py`：真太阳时换算（经度4分钟/度 + Spencer均时差公式）
- 修改 `bazi.py`：新增 minutes/lon 参数，calc_dayun() (起运年龄+8步大运)，calc_shensha() (9种神煞)
- 前端 `BaziInput.tsx`：年/月/日/时/分 五维选择 + 地区城市按钮 + 经度手动输入
- 前端 `BaziDisplay.tsx`：日主大字 + 四柱表格 + 纳音 + 神煞badge + 五行柱状图 + 大运网格(4×2) + 命理概要

### #2 六爻纳甲 — 完整装卦 + 日辰月建 ✅
- 新建 `zhuanggua.py`：含64卦生成、8纯卦纳甲表、八宫卦序+世应、六亲计算、六兽排列、旬空、月破、用神建议
- 修改 `liuyao.py`：cast_liuyao 接受外部 coin_values
- 前端 `LiuyaoInput.tsx`：起卦日期 + 地点 + 性别 + 问题
- 前端 `LiuyaoDisplay.tsx`：各爻显示纳甲干支/六亲/六兽/世应/旬空/月破/动爻标记
- 新增 `liuyao-input` step 于 Divination.tsx

### #3 梅花易数 — 体用生克分析 ✅
- 修改 `meihua.py`：新增 analyze_tiyong() + 五行生克关系表 + 五种解读文案
- 前端 `Divination.tsx`：体用生克卡片（体卦/用卦/关系/判词/详情）

### #4 灵签占辞 — 问题关键词池 ✅
- 修改 `lingqian.py`：新增 18个关键词×卦象映射表，_filter_by_keywords()
- `draw_qian(question=)` 支持关键词过滤后随机
- 前端：handleQuestionSubmit 将 question 注入 params

## 新增/修改文件
```
新增:
  backend/divination/location.py    # 城市经纬度库
  backend/divination/solar_time.py  # 真太阳时计算
  backend/divination/zhuanggua.py   # 六爻完整装卦引擎
  frontend/src/components/divination/LiuyaoInput.tsx

修改:
  backend/divination/bazi.py          # +真太阳时/大运/神煞
  backend/divination/liuyao.py        # +coin_values参数/_line_type
  backend/divination/meihua.py        # +analyze_tiyong/体用生克
  backend/divination/lingqian.py      # +关键词映射/过滤
  backend/api/divination.py           # 全部方法参数传递升级
  frontend/src/types/index.ts         # +tiyong/liuyao-input step
  frontend/src/pages/Divination.tsx   # +liuyao-input/tiyong渲染
  frontend/src/components/divination/BaziInput.tsx     # 完整重写
  frontend/src/components/divination/BaziDisplay.tsx   # 完整重写
  frontend/src/components/divination/LiuyaoDisplay.tsx # 完整重写
  frontend/src/components/divination/LiuyaoToss.tsx    # onComplete签名
```

## 产出
📦 `C:\Users\13736\.qclaw\workspace\xuanjian\frontend\release\XuanJian-Setup-1.0.0.exe`

## WeChat 通知
4 条均已发送至 324189585 (wechat-access)
