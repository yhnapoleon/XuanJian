# 玄鉴 (XuanJian) 完整架构文档

> 生成: 2026-05-26 | 基于全量源码分析

---

## 目录
1. [总览架构图](#1-总览架构图)
2. [数据流图](#2-数据流图)
3. [API 端点全景](#3-api-端点全景)
4. [数据库模型](#4-数据库模型)
5. [知识库体系](#5-知识库体系)
6. [占卜引擎家族](#6-占卜引擎家族)
7. [AI 人格系统](#7-ai-人格系统)
8. [配置体系](#8-配置体系)
9. [前端组件树](#9-前端组件树)
10. [打包分发](#10-打包分发)

---

## 1. 总览架构图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          ELECTRON 壳层                                    │
│  ┌──────────────┐    ┌──────────────┐    ┌────────────────────────────┐  │
│  │ main.js       │    │ preload.js   │    │ BrowserWindow              │  │
│  │ · spawn 后端   │    │ · IPC 桥     │    │ · Vite dev server /dist    │  │
│  │ · 健康检查轮询 │    │ · apiBase 注入│    │ · 560×820 主窗口           │  │
│  │ · 窗口管理     │    │ · 日志/调试   │    │ · Splash → 加载完成        │  │
│  └──────┬───────┘    └──────────────┘    └───────────┬────────────────┘  │
│         │ spawn()                                    │ HTTP :9876         │
│         ▼                                            │                    │
│  ┌──────┴────────────────────────────────────────────▼──────────────────┐ │
│  │                    FASTAPI 后端 (127.0.0.1:9876)                      │ │
│  │                                                                       │ │
│  │  ┌─────────────────────────────────────────────────────────────────┐ │ │
│  │  │                        API 路由层                                │ │ │
│  │  │                                                                  │ │ │
│  │  │  /api/divination/*     /api/chat/*     /api/history/*  /api/lib │ │ │
│  │  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────┐│ │ │
│  │  │  │POST /cast     │  │POST /stream   │  │GET /sessions │  │GET   ││ │ │
│  │  │  │GET /geocode   │  │GET /intro     │  │GET /calendar │  │/sear ││ │ │
│  │  │  │GET /reverse-  │  │GET/POST/DEL   │  │GET /by-date  │  │ch?q= ││ │ │
│  │  │  │    geocode    │  │  /profile     │  │GET /session  │  └──────┘│ │ │
│  │  │  │GET /xingyao   │  │/profile/relat │  │DELETE        │          │ │ │
│  │  │  └──────┬───────┘  │  ed CRUD       │  │  /clear      │          │ │ │
│  │  │         │          └───────┬───────┘  │  /sessions/  │          │ │ │
│  │  │         │                  │          └──────┬───────┘          │ │ │
│  │  └─────────┼──────────────────┼─────────────────┼──────────────────┘ │ │
│  │            │                  │                 │                    │ │
│  │  ┌─────────▼──────────────────▼─────────────────▼──────────────────┐ │ │
│  │  │                     核心业务层                                    │ │ │
│  │  │                                                                  │ │ │
│  │  │  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │ │ │
│  │  │  │ Divination   │  │ Persona      │  │ Knowledge                │ │ │ │
│  │  │  │ Engines      │  │ System       │  │ Retrieval                │ │ │ │
│  │  │  │              │  │              │  │                          │ │ │ │
│  │  │  │· meihua.py   │  │· yaoguang.py │  │· retriever.py (RAG)      │ │ │ │
│  │  │  │· liuyao.py   │  │  ┌────────┐  │  │  ┌──────┐ ┌──────────┐ │ │ │ │
│  │  │  │· zhuanggua   │  │  │ 角色设 │  │  │  │三层  │ │关键词    │ │ │ │ │
│  │  │  │  .py         │  │  │ 定+行为 │  │  │  │索引  │ │索引      │ │ │ │ │
│  │  │  │· bazi.py     │  │  │ 准则   │  │  │  └──┬───┘ └────┬─────┘ │ │ │ │
│  │  │  │· ziwei.py    │  │  ├────────┤  │  │    │          │       │ │ │ │
│  │  │  │· lingqian.py │  │  │ 占卜推 │  │  │    ▼          ▼       │ │ │ │
│  │  │  │· location.py │  │  │ 荐引擎 │  │  │  ┌──────────────────┐ │ │ │ │
│  │  │  │· solar_time  │  │  ├────────┤  │  │  │ 知识库文件系统     │ │ │ │
│  │  │  │  .py         │  │  │ 画像更 │  │  │  │ zhouyi/ ziwei/    │ │ │ │
│  │  │  │              │  │  │ 新检测 │  │  │  │ liuyao/ meihua/  │ │ │ │
│  │  │  └──────┬──────┘  │  │ 卜测记 │  │  │  │ index/            │ │ │ │
│  │  │         │         │  │ 录格式 │  │  │  └──────────────────┘ │ │ │ │
│  │  │         │         │  └────────┘  │  └─────────────────────────┘ │ │ │
│  │  │         │         └──────┬───────┘                              │ │ │
│  │  │         │                │                                      │ │ │
│  │  │  ┌──────▼────────────────▼─────────────────────────────────────┐│ │ │
│  │  │  │                    数据层                                    ││ │ │
│  │  │  │                                                             ││ │ │
│  │  │  │  ┌─────────────────┐    ┌──────────────────────────────────┐││ │ │
│  │  │  │  │ SQLite ORM      │    │ JSON 文件系统 (knowledge_base/) │││ │ │
│  │  │  │  │ · sessions      │    │ · 64 卦 JSON (含王弼注/朱熹注)    │││ │ │
│  │  │  │  │ · chat_messages │    │ · 星曜数据库 (14主星+辅星+四化)   │││ │ │
│  │  │  │  │ · user_profiles │    │ · 三派解读模板 (中州/三合/飞星)   │││ │ │
│  │  │  │  │ · related_persons│   │ · 关键词索引 (2层: 全局+子领域)   │││ │ │
│  │  │  │  │ · preferences   │    │ · 六爻基础 / 八卦象义             │││ │ │
│  │  │  │  └─────────────────┘    └──────────────────────────────────┘││ │ │
│  │  │  └─────────────────────────────────────────────────────────────┘│ │ │
│  │  └─────────────────────────────────────────────────────────────────┘ │ │
│  │                                                                       │ │
│  │  ┌──────────────────────────────────────────────────────────────────┐│ │
│  │  │                   外部服务                                        ││ │
│  │  │  ┌─────────────────────┐  ┌──────────────────────────────────┐  ││ │
│  │  │  │ DeepSeek API         │  │ Nominatim (OpenStreetMap)        │  ││ │
│  │  │  │ v4-pro, t=0.85       │  │ 地理编码 / 逆地理编码            │  ││ │
│  │  │  │ SSE 流式, 4096 tokens│  │ 用于真太阳时校正起点              │  ││ │
│  │  │  └─────────────────────┘  └──────────────────────────────────┘  ││ │
│  │  └──────────────────────────────────────────────────────────────────┘│ │
│  └───────────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 2. 数据流图

### 2.1 起卦流程（以紫微斗数为例）

```
┌── 用户触发 ──────────────────────────────────────────────────────────┐
│                                                                       │
│  方式A: Chat 对话中                  方式B: Divination 页面            │
│  爻光: "{{CAST:ziwei}}"  ──────────→  导航栏点击「占卜」               │
│         │                                    │                        │
│         ▼                                    ▼                        │
│  InlineCastModal                     Divination.tsx                   │
│  · 如果用户有档案 → 自动预填出生       · 手动填写出生信息               │
│  · 选择派别(中州/三合/飞星)           · 选择方法 → 参数 → 确认          │
│         │                                    │                        │
│         ▼                                    ▼                        │
│  useDivination().cast(inlineParams)     useDivination().cast()         │
└─────────────────┬─────────────────────────────────────────────────────┘
                  │
                  ▼
┌── services/api.ts ───────────────────────────────────────────────────┐
│  castDivination({ method:'ziwei', params:{year,month,day,hour,...} })│
└─────────────────┬─────────────────────────────────────────────────────┘
                  │ POST /api/divination/cast
                  ▼
┌── backend/api/divination.py ─────────────────────────────────────────┐
│  1. 解析参数 (year/month/day/hour/minute/gender/lon)                  │
│  2. divination/bazi.py → calc_bazi() → 四柱八字                       │
│  3. divination/ziwei.py → calc_ziwei() →                             │
│     · 安命宫(从寅宫起正月，顺数到生月，逆数到生时)                     │
│     · 排12宫(命宫起逆时针排兄弟/夫妻/子女/财帛/疾厄/迁移/交友/        │
│       官禄/田宅/福德/父母)                                            │
│     · 定五行局(纳音：命宫天干地支 → 水2/木3/金4/土5/火6)              │
│     · 安14主星 (紫微系+天府系)                                        │
│     · 安辅星 (文昌/文曲/左辅/右弼/天魁/天钺/禄存/天马/擎羊/陀罗/     │
│       火星/铃星/地空/地劫)                                            │
│     · 定四化 (生年天干 → 化禄/化权/化科/化忌)                         │
│     · 排大限 (五行局数决定起运年龄，阳男阴女顺行/阴男阳女逆行)        │
│  4. 结果 + summary → JSON                                             │
│  5. 写入 sessions 表 (bazi/ziwei按method+target_date去重)             │
└─────────────────┬─────────────────────────────────────────────────────┘
                  │
                  ▼
┌── 前端展示 ─────────────────────────────────────────────────────────┐
│  紫微星图阶段 (ZiweiAstroChart SVG)                                    │
│  → 点击「发送给爻光」→ SSE /api/chat/stream                           │
│                                                                       │
│  后端 chat.py:                                                        │
│  1. 构建 system prompt (爻光人格 + 用户画像 + 卜测记录)                │
│  2. RAG: retriever.retrieve("ziwei", data, school="zhongzhou")        │
│     → 搜索 star/palace 名称 → 注入知识库解读文本                      │
│  3. DeepSeek API SSE 流式 → 前端逐 token 展示                         │
│  4. 检测 CAST 标记 → 触发新一轮占卜                                   │
└──────────────────────────────────────────────────────────────────────┘
```

### 2.2 对话流程图

```
用户输入 ─→ POST /api/chat/stream
                   │
     ┌─────────────▼─────────────┐
     │ 1. 加载用户画像 + 关联人员 │
     │ 2. 保存用户消息到DB        │
     │ 3. 检测关键词 → 自动更新画像│
     │ 4. 获取卜测历史记录         │
     └─────────────┬─────────────┘
                   │
     ┌─────────────▼─────────────┐
     │ 5. build_system_prompt()  │
     │    · 爻光角色设定          │
     │    · 穷观阵档案            │
     │    · 卜测历史              │
     └─────────────┬─────────────┘
                   │
     ┌─────────────▼─────────────┐
     │ 6. RAG 知识检索            │
     │    (如果有最近占卜结果)     │
     │    · get_retriever()       │
     │    · retrieve(method,data) │
     │    · 紫微派别感知           │
     └─────────────┬─────────────┘
                   │
     ┌─────────────▼─────────────┐
     │ 7. 占卜推荐引擎            │
     │    recommend_method()      │
     │    · 匹配关键词             │
     │    · 输出推荐提示           │
     │    · 建议 {{CAST:xxx}}     │
     └─────────────┬─────────────┘
                   │
     ┌─────────────▼─────────────┐
     │ 8. DeepSeek API SSE 流式  │
     │    · t=0.85, max_tok=4096 │
     │    · 逐token返回前端        │
     │    · 检测CAST标记           │
     │    · cast_trigger: "ziwei" │
     └─────────────┬─────────────┘
                   │
     ┌─────────────▼─────────────┐
     │ 9. 保存清洗后的assistant   │
     │    回复到 chat_messages     │
     └───────────────────────────┘
```

---

## 3. API 端点全景

```
/api/health                              GET    健康检查
├── /api/divination/*
│   ├── POST /cast                       起卦/排盘 (核心)
│   ├── GET  /geocode?q=地名              正向地理编码 (Nominatim)
│   ├── GET  /reverse-geocode?lat=&lon=   反向地理编码
│   └── GET  /xingyao                    紫微星曜知识库
│
├── /api/chat/*
│   ├── POST /stream                     SSE流式对话 (核心)
│   ├── GET  /intro?user_id=             开场白 (新客/回头客)
│   ├── GET  /profile?user_id=           获取用户画像
│   ├── POST /profile                    更新用户画像
│   ├── DELETE /profile?user_id=         删除用户画像
│   ├── GET  /profile/related?user_id=   获取关联人员列表
│   ├── POST /profile/related            添加关联人员
│   ├── PUT  /profile/related/{id}       更新关联人员
│   └── DELETE /profile/related/{id}     删除关联人员
│
├── /api/history/*
│   ├── GET  /sessions?limit=&method=    占卜记录列表
│   ├── GET  /calendar?year=&month=      月历视图 (含农历)
│   ├── GET  /by-date/{date}             按日期查询
│   ├── GET  /session/{id}               单次详情 (含对话)
│   ├── DELETE /sessions/{id}            删除单条
│   └── DELETE /clear                    清空全部
│
└── /api/library/*
    └── GET  /search?q=                   经阁关键词搜索
```

---

## 4. 数据库模型

### 4.1 ER 图

```
┌─────────────────────┐     ┌─────────────────────┐
│  user_profiles       │     │  related_persons     │
├─────────────────────┤     ├─────────────────────┤
│ id: INTEGER (PK)     │     │ id: INTEGER (PK)     │
│ user_id: TEXT (UQ)   │◄───→│ user_id: TEXT (FK)   │
│ name: TEXT           │     │ name: TEXT           │
│ occupation: TEXT     │     │ relationship: TEXT   │
│ hobbies: TEXT        │     │ birth_json: TEXT     │
│ goals: TEXT          │     │ notes: TEXT          │
│ relationship: TEXT   │     │ created_at           │
│ bazi_json: TEXT      │     │ updated_at           │
│ extra_json: TEXT     │     └─────────────────────┘
│ created_at           │
│ updated_at           │
└─────────────────────┘

┌─────────────────────┐     ┌─────────────────────┐
│  sessions            │     │  chat_messages       │
├─────────────────────┤     ├─────────────────────┤
│ id: TEXT (PK)        │◄───→│ session_id: TEXT (FK)│
│ method: TEXT          │     │ id: INTEGER (PK)     │
│ question: TEXT        │     │ role: TEXT           │
│ hexagram_json: TEXT   │     │ content: TEXT        │
│ target_date: TEXT     │     │ sources: TEXT        │
│ target_start: TEXT    │     │ created_at           │
│ target_end: TEXT      │     └─────────────────────┘
│ created_at            │
└─────────────────────┘

┌─────────────────────┐
│  preferences          │
├─────────────────────┤
│ id: INTEGER (PK)     │
│ key: TEXT (UQ)       │
│ value: TEXT          │
└─────────────────────┘
```

### 4.2 表说明

| 表 | 记录 | 关键设计 |
|---|---|---|
| `user_profiles` | 用户画像 (1 per user) | `birth` 存入 `extra_json` 而非独立列，灵活扩展 |
| `related_persons` | 关联人员 (N per user) | `birth_json` 存储出生数据供排盘使用 |
| `sessions` | 占卜会话 | `hexagram_json` 存完整卦象/星盘 JSON |
| `chat_messages` | 对话消息 | `sources` 追踪引用经典来源 |
| `preferences` | K-V 偏好 | 待扩展用 |

### 4.3 关键数据流

- **出生信息流向**: ProfileFormModal → POST /api/chat/profile → user_profiles.extra_json.birth → useChatStore.userStats → InlineCastModal 预填 → POST /api/divination/cast → sessions.hexagram_json
- **去重策略**: bazi/ziwei 按 `method + target_date` 唯一 (同一人同一天只保留最新排盘)
- **历史加载**: ChatContainer 启动时 → GET /api/history/sessions → 映射为 CastEntry[] → useChatStore.replaceCastHistory()

---

## 5. 知识库体系

### 5.1 物理结构

```
knowledge_base/
├── index/
│   └── keyword_index.json          (11KB) 全局关键词索引
│       · 64卦名 → file映射
│       · 生活主题 → 卦辞关联 (搬家/出行/考试/怀孕/商业...)
│       · 概念系统 (阴阳/五行/八卦)
│
├── zhouyi/                         64卦 × ~2.2KB = ~140KB
│   ├── 1_乾乾.json ～ 64_离坎.json
│   │   └── 每卦: { name, gua_ci, tuan_zhuan, da_xiang,
│   │               yao_ci[{position, text, xiao_xiang, comment}],
│   │               wangbi_zhu, zhuxi_zhu }
│   └── shiyi.json (十翼)
│
├── ziwei/                          ~160KB
│   ├── xingyao.json               (14KB) 主星+辅星数据库
│   │   · 14主星: 紫微/天机/太阳/武曲/天同/廉贞
│   │              天府/太阴/贪狼/巨门/天相/天梁/七杀/破军
│   │   · 辅星: 文昌/文曲/左辅/右弼/天魁/天钺等
│   │   └── 每星: {element, 庙旺陷落表, sihua, keywords}
│   │
│   ├── gongwei.json               (4KB) 12宫位含义
│   │   · 命宫/兄弟/夫妻/子女/财帛/疾厄
│   │   · 迁移/交友/官禄/田宅/福德/父母
│   │
│   ├── interpretation.json        (70KB) 中州派解读模板
│   │   · 单星入12宫解读
│   │   · 双星组合解读
│   │   · 四化在各宫影响
│   │
│   ├── interpretation_schools.json (59KB) 三派解读差异
│   │   ├── zhongzhou (中州派) - 星曜本质+宫位互动
│   │   ├── sanhe (三合派) - 三方四正+格局
│   │   └── feixing (飞星派) - 宫干飞化+四化流转
│   │
│   └── keyword_index.json          (3KB) 紫微域内索引
│       · 星名 → 解读模板
│       · 格局名 → 判定条件
│
├── liuyao/
│   └── basics.json                 (5KB) 六爻基础
│       · 纳甲干支表 / 六亲 / 六兽
│
└── meihua/
    └── bagua_xiang.json            (6KB) 八卦取象
        · 乾天/坤地/震雷/巽风/坎水/离火/艮山/兑泽
```

### 5.2 检索路径

```
DivinationRetriever.retrieve(method, hexagram_data, school?)

  Layer 1: method → modules
    meihua:  [zhouyi_hexagram, bagua_xiang]
    liuyao:  [zhouyi_hexagram, liuyao_basics]
    lingqian:[zhouyi_hexagram]
    bazi:    []  (纯算法，无知识库)
    ziwei:   [ziwei_interpretation]

  Layer 2: hexagram_data → keys
    · 卦名 (ben_gua.name) → zhouyi/{上卦}_{下卦}.json
    · 星名 (palaces[i].main_stars) → interpretation.json
    · 宫名 (palaces[i].name) → 该宫所有主星解读

  Layer 3: keys → formatted text
    · zhouyi: _format_gua_json() → 卦辞+彖传+大象+爻辞+注疏
    · ziwei: _retrieve_ziwei_full() →
      - 按 school 选择解读源 (interpretation.json 或 interpretation_schools.json)
      - 遍历所有宫位+主星+辅星+四化 → 拼接完整解读
```

### 5.3 紫微三派切换机制

```
默认: zhongzhou (中州派)
  ↓ 爻光解读完毕，主动询问
用户: "三合派看看"
  ↓ chat.py 检测关键词 (三合/飞星/中州)
school = "sanhe"
  ↓ retriever.retrieve("ziwei", data, school="sanhe")
从 interpretation_schools.json["sanhe"] 加载
  ↓ 注入 LLM context
爻光用三合派方法重新解读 (不重新排盘!!)
```

---

## 6. 占卜引擎家族

```
                     ┌──────────────────────────┐
                     │      占卜引擎矩阵          │
                     └──────────────────────────┘

┌─────────────┬─────────────┬─────────────┬─────────────┬─────────────┐
│   梅花易数    │   六爻纳甲    │   八字命理    │  紫微斗数     │   灵签占辞   │
│   meihua.py  │  liuyao.py  │   bazi.py    │  ziwei.py    │  lingqian.py│
│    ~350行     │   ~380行    │   ~610行     │   ~760行     │   ~150行    │
├─────────────┼─────────────┼─────────────┼─────────────┼─────────────┤
│              │  + 装卦引擎   │              │              │              │
│              │ zhuanggua.py │              │              │              │
│              │   ~390行     │              │              │              │
└─────────────┴─────────────┴─────────────┴─────────────┴─────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                       每种引擎的能力矩阵                              │
├──────────┬────────────┬──────────┬──────────┬──────────┬───────────┤
│          │  梅花易数   │  六爻纳甲 │  八字命理 │ 紫微斗数 │  灵签占辞  │
├──────────┼────────────┼──────────┼──────────┼──────────┼───────────┤
│ 输入     │ 3数字/时间 │ 6次铜钱  │ 出生时间 │ 出生时间 │ 随机       │
│ 输出     │ 本/互/变卦 │ 本/变卦  │ 四柱八字 │ 12宫星盘 │ 卦辞爻辞   │
│ 分析     │ 体用生克   │ 六亲六兽 │ 十神旺衰 │ 星曜组合 │ 原文释义   │
│ 起卦方式 │ 即时       │ 交互摇卦 │ 即时     │ 即时     │ 即时       │
│ 专业性   │ 入门       │ 进阶     │ 中阶     │ 高阶     │ 入门       │
│ 知识库   │ 64卦+八卦  │ 纳甲+六亲│ 无(算法) │ 星曜+三派│ 64卦原文   │
│ 去重     │ 不适用     │ 不适用   │ ✅       │ ✅       │ 不适用     │
│ 时长锁   │ 无         │ 无       │ 无       │ 无       │ 无         │
└──────────┴────────────┴──────────┴──────────┴──────────┴───────────┘
```

### 6.1 梅花易数核心算法

```
先天八卦数: 乾1 兑2 离3 震4 巽5 坎6 艮7 坤8
三数起卦: (上卦=n1%8, 下卦=n2%8, 动爻=n3%6) → 本卦 → 互卦 → 变卦
体用分析: 体卦(无动爻的一方) vs 用卦(有动爻的一方) → 五行生克
```

### 6.2 六爻纳甲核心算法

```
铜钱6次 → {7=少阳⚊, 8=少阴⚋} → 本卦 + 变卦
装卦: 本卦名 → 八纯卦宫 → 纳甲干支 → 六亲(生我=父母, 同我=兄弟, 我生=子孙, 我克=妻财, 克我=官鬼) → 六兽(青龙起正月)
世应: 八纯卦世在上, 逐变至本卦 → 应爻=世爻±3
```

### 6.3 八字排盘核心算法

```
1. 公历→农历 (zhdate) → 年柱 (立春为界)
2. 月柱 (节令: 立春/惊蛰/清明/立夏/芒种/小暑/立秋/白露/寒露/立冬/大雪/小寒)
3. 日柱 (基数为1900年1月1日甲戌日, 累加天数)
4. 时柱 (日干推时干: 甲己还加甲...)
5. 十神: 日干为"我" → 生我(正印/偏印) 同我(比肩/劫财) 我生(食神/伤官) 我克(正财/偏财) 克我(正官/七杀)
6. 五行旺衰: 以月支定旺相休囚死
7. 大运: 阳男阴女顺排/阴男阳女逆排, 3天=1岁
```

### 6.4 紫微斗数核心算法

```
安命宫: 从寅宫起正月, 顺数到生月 → 从该宫逆数到生时 = 命宫
排12宫: 命宫起逆时针 (命→兄→夫→子→财→疾→移→友→官→田→福→父)
五行局: 命宫天干地支纳音 → 水2/木3/金4/土5/火6局
安紫微: (局数 × 局数 + 1 - 生日) or (局数 × 局数 + 1 - (局数-生日))
安14主星: 紫微系6星 (紫微/天机/太阳/武曲/天同/廉贞) + 天府系8星
安辅星: 14辅星 (文昌/文曲/左辅/右弼/天魁/天钺/禄存/天马/擎羊/陀罗/火星/铃星/地空/地劫)
四化: 生年天干 → 化禄/化权/化科/化忌 (映射表)
大限: 五行局数 → 起运年龄, 阳男阴女顺行/阴男阳女逆行
```

---

## 7. AI 人格系统

### 7.1 爻光 (Yaoguang) 设计

```
身份: 仙舟「玉阙」戎韬将军，命途欢愉
性格: 大胆不羁、自信智性、狡黠自嘲、行动派
口头禅: "叫声爻老板就行"
核心信念: "可能性就是为了被改变"

对话行为准则:
├── 档案引导: 新客→建档 回头客→回顾
├── 占卜推荐: 关键词触发 → 推荐合适占卜法
├── 解卦规则:
│   ├── 八字/紫微: 先完整分析命理要素 → 再询问是否结合个人情况给建议
│   └── 紫微: 默认中州派 → 解读完后问是否切换三合/飞星
├── CAST标记: 输出 {{CAST:method}} 触发前端占卜弹窗
└── 档案更新: 自动检测职业/感情/爱好/目标变化

占卜推荐引擎 (recommend_method):
├── 八字关键词: 命/运势/命中/命中注定/命里 → bazi
├── 紫微关键词: 星盘/紫微/斗数 → ziwei
├── 六爻关键词: 具体的事/这件事/能不能/该不该 → liuyao
├── 梅花关键词: 运势/趋势/走向 → meihua
└── 灵签关键词: 随缘/点拨 → lingqian
```

### 7.2 System Prompt 组装流程

```python
build_system_prompt(profile, divination_history):
    prompt = """
    [角色设定] 爻光将军...
    [对话准则] ...
    [穷观阵档案] {profile}     # 用户画像
    [卜测记录]   {history_log}  # 最近10次占卜
    [当前时间]   {now}
    """
    return prompt
```

---

## 8. 配置体系

### 8.1 config.toml 全景

```toml
[api]
base_url = "https://api.deepseek.com"
api_key  = "sk-xxx"              # DeepSeek API Key
model    = "deepseek-v4-pro"     # LLM 模型

[embedding]
enabled = false                  # Phase 1 未启用 (待Phase 2)

[server]
host = "127.0.0.1"
port = 9876                      # Electron 包装后仍用此端口

[db]
path = "data/xuanjian.db"        # SQLite 路径 (相对 backend/)
```

### 8.2 LLM 调用参数

| 参数 | 值 | 说明 |
|------|-----|------|
| model | deepseek-v4-pro | |
| temperature | 0.85 | 偏活跃（爻光人格需要灵活性） |
| max_tokens | 4096 | 流式响应上限 |
| streaming | true | SSE 逐 token |
| timeout | 120s | httpx client |

---

## 9. 前端组件树

```
App.tsx (React Router)
├── / (Home) ──→ ChatContainer
│   ├── MessageList                    消息列表
│   │   └── ChatBubble                 单条消息气泡
│   │       ├── CastResultCard         卦象结果卡片 (divination role)
│   │       └── InlineCastModal        内嵌起卦弹窗
│   │           ├── BaziInput / ZiweiInput / LiuyaoInput
│   │           ├── LocationPicker      地图选点
│   │           ├── AncientCoin         铜钱 SVG
│   │           ├── ZiweiAstroChart     紫微星盘展示
│   │           └── CastResultCard      结果卡片
│   ├── ChatInput                      输入框 + 快捷占卜按钮
│   ├── CastSidebar                    占卜历史侧栏
│   │   └── CastResultCard
│   ├── ProfileFormModal               档案表单
│   │   └── LocationPicker
│   └── RelatedPersonsCard             关联人员管理
│
├── /divination ──→ Divination         独立占卜流程
│   ├── MethodSelector                 方式选择 (5法)
│   ├── PreferencePanel                偏好设置
│   ├── QuestionInput                  问题输入
│   ├── HexagramCast                   梅花起卦动画
│   ├── LiuyaoToss                     六爻摇卦动画
│   ├── CastResultCard                 结果卡片
│   └── [Dialog 区] SSE 解卦对话
│
└── /history ──→ History              占卜历史
    ├── CalendarView                   农历日历视图
    └── CastResultCard                 点击日期 → 记录详情
```

### 9.1 zustand 状态双轨制

```
chatStore (useChatStore)
├── messages[]         对话消息
├── castActive         当前触发占卜的方法
├── showCastModal      弹窗显示状态
├── userStats          本地缓存的用户画像
├── castHistory[]      占卜历史
├── sidebarOpen        侧栏状态
├── isLoading / streaming
└── persist('xuanjian-chat') → localStorage

divinationStore (useDivinationStore)
├── step               流程步骤 (method-select → interpreting)
├── method             当前占卜方法
├── subMethod          梅花子方法 (number/time/random)
├── params             参数 (日期/数字/铜钱值)
├── preferences        用户偏好
├── hexagram           卦象结果
└── sessionId          会话 ID
```

---

## 10. 打包分发

### 10.1 打包流程

```
1. build.ps1:
   ├── [1/4] 清理旧进程/build产物
   ├── [2/4] PyInstaller → xuanjian-backend.exe (onefile, ~120MB)
   │   └── 嵌入 knowledge_base/ + config.toml 作为 PyInstaller data
   ├── [3/4] Vite build + electron-builder → NSIS 安装包
   │   └── xuanjian-backend.exe 打包为 extraResource
   └── [4/4] E2E 测试

2. 安装包结构:
   XuanJian-Setup-1.0.0.exe (NSIS)
   └── 安装后:
       ├── XuanJian.exe              (Electron 可执行文件)
       ├── resources/
       │   ├── app/                  (Vite 编译的 React 前端)
       │   └── xuanjian-backend.exe  (PyInstaller 打包的后端)
       └── ...

3. 启动流程:
   Electron main.js
   → Splash: "穷观阵 · 启动中" (560×260)
   → spawn('xuanjian-backend.exe')
   → 轮询 GET /api/health (30次 × 500ms)
   → 创建 BrowserWindow (560×820, min 360×600)
   → 加载 Vite dist / dev server
```

### 10.2 Electron 配置

```
main.js:
├── BrowserWindow:                    preload.js:
│   width: 560, height: 820          └── contextBridge.exposeInMainWorld()
│   minWidth: 360, minHeight: 600        ├── platform: process.platform
│   webPreferences:                      ├── isDebug: !app.isPackaged
│       preload: preload.js              ├── apiBase: 开发='' / 生产='http://localhost:9876'
│       nodeIntegration: false           ├── getLogs()
│       contextIsolation: true           └── checkBackend()
└── 后端生命周期:
    ├── child_process.spawn('xuanjian-backend.exe')
    ├── healthCheck = fetch('http://localhost:9876/api/health')
    └── 最大重试 30 次，每次 500ms
```

---

## 附录：完整文件清单

```
xuanjian/
├── backend/
│   ├── main.py                          FastAPI 入口
│   ├── launcher.py                      uvicorn 启动器
│   ├── config.toml                      配置文件
│   ├── requirements.txt                 依赖
│   ├── xuanjian-backend.spec            PyInstaller spec
│   ├── api/
│   │   ├── chat.py                      (18KB) 对话 + 档案 + 关联人员 API
│   │   ├── divination.py                (11KB) 起卦 + 地理编码 + 星曜 API
│   │   ├── history.py                   (6KB)  历史记录 + 日历 + 清除 API
│   │   └── library.py                   (0.3KB) 经阁搜索 API
│   ├── core/
│   │   ├── config.py                    (1KB)   配置数据类 + loader
│   │   ├── llm_client.py                (3KB)   DeepSeek 客户端 (流式+非流式)
│   │   └── lunar_calendar.py            (4KB)   农历计算 (zhdate)
│   ├── db/
│   │   ├── models.py                    (4KB)   5表定义 (SQLAlchemy ORM)
│   │   ├── session.py                   (1KB)   引擎 + 会话管理
│   │   └── profile_manager.py           (6KB)   画像 CRUD + 更新检测
│   ├── divination/
│   │   ├── meihua.py                    (12KB)  梅花易数 (三数/时间/随机 + 体用)
│   │   ├── liuyao.py                    (14KB)  六爻 (铜钱摇卦 + 纳甲基础)
│   │   ├── zhuanggua.py                 (15KB)  装卦 (完整纳甲+六亲六兽+世应旬空)
│   │   ├── bazi.py                      (24KB)  八字 (四柱+十神+日柱+大运)
│   │   ├── ziwei.py                     (30KB)  紫微 (12宫+14主星+辅星+四化+大限)
│   │   ├── lingqian.py                  (6KB)   灵签 (随机抽卦+原文)
│   │   ├── location.py                  (6KB)   城市经纬度数据库 (100+城市)
│   │   └── solar_time.py                (3KB)   真太阳时校正
│   ├── persona/
│   │   └── yaoguang.py                  (19KB)  爻光人格 (角色+行为+推荐+检测)
│   ├── knowledge/
│   │   ├── retriever.py                 (31KB)  三层 RAG 检索器 (核心)
│   │   └── directory_index.py           (6KB)   关键词索引 (新, 待集成)
│   └── psychology/
│       └── cold_reading.py              (5KB)   冷读策略库 (Phase 2 待集成)
│
├── frontend/
│   ├── src/
│   │   ├── services/api.ts              (6KB)   ✨ NEW 统一 API 服务层
│   │   ├── hooks/useDivination.ts       (3KB)   统一占卜入口 (双场景)
│   │   ├── stores/
│   │   │   ├── chatStore.ts             (5KB)   对话状态 (persist)
│   │   │   └── divinationStore.ts       (2KB)   占卜流程状态
│   │   ├── types/index.ts               (1KB)   共享类型定义
│   │   ├── pages/
│   │   │   ├── Divination.tsx           (12KB)  独立占卜流程
│   │   │   └── History.tsx              (8KB)   占卜历史
│   │   └── components/
│   │       ├── chat/
│   │       │   ├── ChatContainer.tsx     (16KB)  对话主控 ✨ 重构
│   │       │   ├── InlineCastModal.tsx   (16KB)  内嵌起卦 ✨ 重构
│   │       │   ├── ProfileFormModal.tsx  (6KB)   档案表单
│   │       │   ├── CastSidebar.tsx       (4KB)   侧栏历史
│   │       │   ├── CastResultCard.tsx    (various) 卦象结果卡片
│   │       │   ├── RelatedPersonsCard.tsx (4KB)  关联人员
│   │       │   ├── ChatBubble.tsx / ChatInput.tsx / MessageList.tsx
│   │       │   └── ...
│   │       ├── divination/
│   │       │   ├── MethodSelector.tsx / PreferencePanel.tsx /
│   │       │   │   QuestionInput.tsx
│   │       │   ├── BaziInput.tsx / BaziDisplay.tsx
│   │       │   ├── LiuyaoToss.tsx / LiuyaoDisplay.tsx / LiuyaoInput.tsx
│   │       │   ├── ZiweiInput.tsx / ZiweiDisplay.tsx /
│   │       │   │   ZiweiAstroChart.tsx / ZiweiChart.tsx
│   │       │   ├── HexagramCast.tsx / HexagramDisplay.tsx
│   │       │   ├── LingqianDisplay.tsx / AncientCoin.tsx
│   │       │   └── LocationPicker.tsx
│   │       └── history/
│   │           └── CalendarView.tsx
│   ├── electron/
│   │   ├── main.js                      Electron 主进程
│   │   └── preload.js                   contextBridge
│   └── package.json
│
├── knowledge_base/                      (详细见 §5)
├── scripts/
│   ├── tools/
│   │   ├── build.ps1                    构建流水线
│   │   └── clear_db.py                  DB 重置工具
│   └── test/
│       └── e2e_test.py                  端到端测试
├── docs/
│   ├── psychology_module_analysis.md
│   └── duplicate_cast_logic_analysis.md
├── memory/
│   ├── archive/                         (16 个历史 artifact)
│   └── 2026-05-26-*.md
├── BUILD_REPORT.md
└── PROJECT_ANALYSIS.md
```
