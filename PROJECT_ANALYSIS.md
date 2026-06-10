# 玄鉴 (Xuan Jian) — 项目综合分析报告

> 生成时间：2026-05-26 | 分析范围：全项目源码 + 知识库 + 构建配置

---

## 1. 项目概述

**玄鉴**是一个 AI 驱动的中国传统占卜桌面应用，以 Electron 桌面端形式交付。核心特色是引入了一个名为 **爻光（Yaoguang）** 的 AI 人格——灵感来自《崩坏：星穹铁道》中的角色设定——作为占卜对话的主持者。

### 核心价值
- 五种古典占卜法一站式体验
- AI 人格驱动的沉浸式解卦对话
- 本地知识库（RAG）+ LLM 的混合解读
- 用户画像系统（档案 + 关联人员 + 卜测历史）

---

## 2. 技术栈

### 前端 (frontend/)
| 技术 | 用途 |
|------|------|
| Electron 42 | 桌面壳：窗口管理、后端生命周期、IPC |
| React 18 + TypeScript 5 | UI 框架 |
| Vite 5 | 构建工具 |
| TailwindCSS 3.4 | 样式系统 |
| Zustand 4.5 | 状态管理（chatStore / divinationStore） |
| Framer Motion 11 | 动画系统 |
| Leaflet + react-leaflet 4 | 地图选点（地理位置选择器） |
| React Router 6 | 路由（/ /divination /history） |

### 后端 (backend/)
| 技术 | 用途 |
|------|------|
| Python 3 (FastAPI 0.111) | API 框架 |
| Uvicorn | ASGI 服务器 |
| SQLAlchemy 2.0 + SQLite | ORM + 本地数据库 |
| httpx (async) | DeepSeek API 客户端 |
| Pydantic 2.7 | 数据校验 |
| zhdate | 农历转换（紫微斗数用） |

### AI
| 服务 | 模型 |
|------|------|
| DeepSeek API | deepseek-v4-pro（t=0.85，4096 tokens，SSE 流式） |

### 打包
| 工具 | 说明 |
|------|------|
| PyInstaller | 后端打包为 xuanjian-backend.exe |
| electron-builder | 前端打包为 NSIS Windows 安装包 |
| 架构 | 打包后后端 exe 嵌入 Electron 作为 extraResource |

---

## 3. 架构概览

```
┌──────────────────────────────────────────────────────────┐
│                    Electron 壳                            │
│  ┌──────────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │ main.js      │  │preload.js│  │ BrowserWindow     │  │
│  │ (启动exe/健康 │  │(IPC桥)   │  │ (Vite dev / dist) │  │
│  │  检查/日志)   │  │          │  │                   │  │
│  └──────┬───────┘  └──────────┘  └─────────┬─────────┘  │
│         │                                  │             │
│     spawn()                          HTTP :9876          │
│         │                                  │             │
│  ┌──────▼──────────────────────────────────▼──────┐      │
│  │              FastAPI Backend                     │      │
│  │                                                  │      │
│  │  ┌─────────┐ ┌──────────┐ ┌──────────────────┐ │      │
│  │  │divination│ │chat(SSE) │ │  history/library │ │      │
│  │  │ API      │ │+ persona │ │  API             │ │      │
│  │  └────┬─────┘ └────┬─────┘ └────────┬─────────┘ │      │
│  │       │            │               │            │      │
│  │  ┌────▼────────────▼───────────────▼─────────┐  │      │
│  │  │         Divination Engines                 │  │      │
│  │  │  meihua │ liuyao │ bazi │ ziwei │ lingqian│  │      │
│  │  └───────────────────────────────────────────┘  │      │
│  │                                                 │      │
│  │  ┌──────────┐ ┌──────────┐ ┌────────────────┐  │      │
│  │  │Knowledge │ │ Persona  │ │  Psychology    │  │      │
│  │  │Retriever │ │ yaoguang │ │  cold_reading  │  │      │
│  │  │  (RAG)   │ │ (爻光人格)│ │  (冷读策略)    │  │      │
│  │  └────┬─────┘ └──────────┘ └────────────────┘  │      │
│  │       │                                         │      │
│  │  ┌────▼─────┐  ┌─────────────────┐             │      │
│  │  │SQLite DB │  │ Knowledge Base  │             │      │
│  │  │ (ORM)    │  │ (JSON files)    │             │      │
│  │  └──────────┘  └─────────────────┘             │      │
│  └─────────────────────────────────────────────────┘      │
│                                                            │
│  ┌──────────────────────────────────────────────┐         │
│  │            DeepSeek API (LLM)                 │         │
│  │  /v1/chat/completions (stream + non-stream)   │         │
│  └──────────────────────────────────────────────┘         │
└──────────────────────────────────────────────────────────┘
```

---

## 4. 后端模块详解

### 4.1 API 层 (backend/api/)

| 文件 | 路由 | 功能 |
|------|------|------|
| `divination.py` | `/api/divination/*` | 起卦/排盘核心入口，六种占卜法统一路由；地理编码代理；星曜知识查询 |
| `chat.py` | `/api/chat/*` | SSE 流式对话（核心），用户画像 CRUD，关联人员管理，开场白 intro |
| `history.py` | `/api/history/*` | 占卜记录列表 + 农历月历视图 |
| `library.py` | `/api/library/*` | 经阁关键词搜索 |

### 4.2 占卜引擎 (backend/divination/)

| 模块 | 行数 | 功能 |
|------|------|------|
| `meihua.py` | ~350 | 梅花易数：数字/时间/随机起卦，体用生克分析，64卦完整表 |
| `liuyao.py` | ~380 | 六爻装卦：铜钱摇卦、纳甲、六亲、六兽、世应计算 |
| `zhuanggua.py` | ~390 | 六爻完整装卦：八卦纳甲、世应、六亲、六兽、旬空月破 |
| `bazi.py` | ~610 | 八字排盘：四柱计算（公历→农历转换）、十神、五行旺衰、身强身弱、大运推算 |
| `ziwei.py` | ~760 | 紫微斗数：安命宫、排12宫、定五行局、安14主星+辅星、定四化、排大限 |
| `lingqian.py` | ~150 | 灵签：从 local JSON 随机抽取64卦之一的卦辞爻辞 |
| `location.py` | ~140 | 中国城市经纬度数据库（100+ 城市） |
| `solar_time.py` | ~70 | 真太阳时校正计算 |

> **注**: `_iztro_ref/` 目录是 [iztro](https://github.com/SylarLong/iztro) 开源 JS 紫微斗数排盘库的完整克隆，作为参考实现，实际上后端 `ziwei.py` 是独立用 Python 重写的。

### 4.3 AI 人格系统 (backend/persona/yaoguang.py)

**爻光将军** — 完整角色设定：

- **身份**：仙舟「玉阙」戎韬将军，命途欢愉
- **视觉特征**：粉色长发，额间「观自在眼」法眼
- **性格**：大胆不羁、自信智性、狡黠自嘲、行动派
- **核心信念**：「可能性就是为了被改变」
- **功能**：
  - 构建完整 system prompt（含角色设定 + 用户画像 + 卜测记录）
  - 占卜推荐引擎（关键词匹配 → 推荐合适占卜法）
  - 档案更新检测（自动识别职业/感情/兴趣/目标变化）
  - 卜测记录格式化（注入 LLM 上下文）

### 4.4 知识检索 (backend/knowledge/retriever.py)

三层 RAG 架构：

```
Layer 1: method → 知识模块列表
  meihua → ["zhouyi_hexagram", "bagua_xiang"]
  liuyao → ["zhouyi_hexagram", "liuyao_basics"]
  lingqian → ["zhouyi_hexagram"]
  bazi → [] (无知识库，纯算法)
  ziwei → ["ziwei_interpretation"]

Layer 2: 占卜结果 → 具体知识键（卦名/星名/宫名）
Layer 3: 键 → 格式化知识文本（注入 LLM）
```

紫微斗数支持三派切换：中州派（默认）/ 三合派 / 飞星派，各有独立的知识注入。

### 4.5 心理引导 (backend/psychology/cold_reading.py)

冷读策略库 + 追问模板，分维度：通用、事业、感情、财运、健康。

### 4.6 数据库模型 (backend/db/models.py)

| 表名 | 用途 |
|------|------|
| `sessions` | 占卜会话（方法、卦象JSON、时间范围） |
| `chat_messages` | 对话消息（role、content、引用来源） |
| `preferences` | 用户偏好（K-V） |
| `user_profiles` | 用户画像（姓名、职业、兴趣、目标、感情、出生信息） |
| `related_persons` | 关联人员（家人/伴侣/朋友档案，含出生数据） |

---

## 5. 前端模块详解

### 5.1 页面路由

```
/              → ChatContainer（爻光对话主页）
/divination    → Divination（独立起卦流程）
/history       → History（占卜历史 + 日历视图）
```

### 5.2 核心组件

**对话系统 (components/chat/)**：
- `ChatContainer.tsx`（~530行）：主控制器，管理对话流、CAST标记检测、SSE流式渲染、档案表单
- `InlineCastModal.tsx`（~480行）：内联起卦面板（支持所有占卜法）
- `ProfileFormModal.tsx`：用户档案表单
- `RelatedPersonsCard.tsx`：关联人员卡片
- `CastSidebar.tsx` / `CastResultCard.tsx`：侧栏历史 + 结果卡片

**占卜系统 (components/divination/)**：
- 每种占卜法有 Input + Display 组件对
- `MethodSelector.tsx`：五法选择器
- `HexagramCast.tsx`：梅花起卦动画
- `LiuyaoToss.tsx`：铜钱摇卦动画
- `ZiweiAstroChart.tsx`：紫微12宫星盘可视化
- `BaziDisplay.tsx`：八字四柱展示

**历史系统 (components/history/)**：
- `CalendarView.tsx`：农历月历 + 每日占卜标记

### 5.3 状态管理

- `chatStore.ts`：消息列表、SSE流状态、CAST标记、用户统计、侧栏
- `divinationStore.ts`：占卜方法、步骤、参数、结果

---

## 6. 知识库结构 (knowledge_base/)

```
knowledge_base/
├── zhouyi/          64卦 JSON（卦名、卦辞、彖传、大象、爻辞 + 王弼注/朱熹注）
│   ├── 1_乾乾.json ... 64_离坎.json
├── ziwei/           紫微斗数知识
│   ├── xingyao.json         星曜数据库（14主星+辅星+四化）
│   ├── gongwei.json          12宫位含义
│   ├── interpretation.json   解读模板（中州派）
│   ├── interpretation_schools.json  三派解读差异
│   └── keyword_index.json    关键词索引
├── liuyao/
│   └── basics.json           六爻基础知识
├── meihua/
│   └── bagua_xiang.json      八卦取象
└── index/
    └── keyword_index.json    全局关键词索引
```

---

## 7. 用户交互流程

```
用户打开应用
  │
  ├─ 新客 → 爻光开场白 → 引导填写档案
  │    └─ 填档后 → 爻光建议排盘/占卜
  │
  └─ 回头客 → 爻光问候 + 穷观阵档案回顾
       │
       ├─ 自然对话（爻光人格）
       │    ├─ 检测关键词 → 推荐占卜法
       │    ├─ 检测档案变更 → 自动更新
       │    └─ 输出 {{CAST:method}} → 触发占卜界面
       │
       ├─ 手动起卦（/divination 页面）
       │    └─ 选择方法 → 填写参数 → 起卦 → 结果展示 + 爻光解读
       │
       └─ 经阁搜索（暂未暴露 UI 入口）
```

### 关键机制

1. **CAST 标记系统**：AI 输出 `{{CAST:meihua}}` 等标记，前端检测后自动弹出对应起卦界面
2. **内联起卦**：ChatContainer 内含 InlineCastModal，不跳页完成起卦
3. **八字/紫微自动取数**：档案中有出生信息时，AI 直接 CAST，穷观阵自动填入数据
4. **紫微三派切换**：首次用中州派 → 解读完毕 → 询问是否看三合/飞星 → 切换知识库重新解读（不重新排盘）

---

## 8. 数据流示例：紫微斗数

```
1. 用户: "帮我算紫微"
2. 爻光: "让穷观阵为你推演一番 {{CAST:ziwei}}"
3. 前端: 检测 CAST → 弹出 ZiweiInput（自动填入档案出生数据）
4. 用户确认 → POST /api/divination/cast
5. 后端: calc_ziwei() →
   - bazi.py: 计算四柱 + 农历日期
   - ziwei.py: 安命宫 → 排12宫 → 定五行局 → 安14主星 → 安辅星 → 定四化 → 排大限
6. 返回: session_id + hexagram (完整星盘 JSON) + summary
7. 前端: 展示 ZiweiAstroChart (12宫可视化) + SSE chat 继续
8. 后端 chat: 触发 RAG → retriever.retrieve("ziwei", data, "zhongzhou")
   → 搜索 star names + palace names → 注入中州派解读模板 + 星曜知识
9. LLM 收到: system prompt (爻光+画像+卜测记录) + knowledge_context + 星盘数据
10. 爻光逐宫解说...
11. 解读完毕 → 爻光问: "要不要看三合派或飞星派视角？"
12. 用户: "三合派看看"
13. 后端: retriever.retrieve("ziwei", data, "sanhe") → 切换知识注入
14. LLM: 用三合派方法重新解读差异（不重新 CAST）
```

---

## 9. 项目状况评估

### 已完成 ✅
- [x] 五种占卜引擎核心算法（梅花/六爻/八字/紫微/灵签）
- [x] 爻光 AI 人格系统（角色设定、档案管理、推荐引擎）
- [x] SSE 流式对话 + CAST 标记机制
- [x] RAG 知识检索（三层索引 + 紫微三派切换）
- [x] SQLite 数据持久化（会话/消息/画像/关联人员）
- [x] 前端12宫星盘可视化 + 八字展示
- [x] Electron 打包（splash screen + 后端 exe 嵌入）
- [x] 64卦完整知识库（卦辞/爻辞 + 王弼注 + 朱熹注）
- [x] 星曜知识库 + 宫位知识 + 三派解读模板
- [x] 月历视图 + 历史记录
- [x] 地图选点（Leaflet + Nominatim）

### 存在问题 ⚠️
1. **根目录混乱**：大量临时测试/调试脚本（40+ .py 文件）、benchmark、spot check 直接散落在 backend/ 和 scripts/ 下
2. **知识库构建脚本未整理**：`build_knowledge.py`（79KB）、`build_school_knowledge.py`（59KB）、`build_ziwei_knowledge.py`（34KB）体积庞大，属于一次性构建工具
3. **config.toml 含硬编码 API key**（需确认是否已轮换）
4. **Embedding 未启用**：RAG 当前依赖关键词匹配而非语义搜索
5. **psychology 模块未集成**：冷读策略已写好但未接入对话流
6. **双前端入口数据结构**：ChatContainer 和 Divination 页面各有一套起卦逻辑，存在代码重复
7. **Python 版本未锁定**：requirements.txt 无版本 pinning
8. **E2E 测试不完善**：test 文件零散，无 CI 配置

### 建议优先级
1. **高**：清理根目录临时文件，整理 scripts/
2. **高**：确认并轮换 API key
3. **中**：统一 ChatContainer 和 Divination 共用起卦逻辑
4. **中**：接入 cold_reading 心理引导到对话流
5. **中**：添加 Embedding 语义搜索（Phase 2）
6. **低**：添加 CI/CD、版本锁定、更多测试

---

## 10. 文件大小统计

| 类别 | 文件数（估） | 代码行数（估） |
|------|------------|--------------|
| 后端核心（api/core/db/divination/persona/knowledge/psychology） | ~25 .py | ~160,000 行 |
| 前端组件 | ~35 .tsx/.ts | ~150,000 行 |
| 知识库 JSON | ~70 .json | 大量结构化数据 |
| 脚本/测试 | ~35 .py | 大量辅助代码 |
| Electron 壳 | 2 .js | ~280 行 |

---

## 附录：关键路径速查

| 目的 | 文件 |
|------|------|
| 后端入口 | `backend/main.py` |
| 配置 | `backend/config.toml` |
| 所有 API 路由 | `backend/api/*.py` |
| LLM 客户端 | `backend/core/llm_client.py` |
| 爻光人格 | `backend/persona/yaoguang.py` |
| RAG 检索器 | `backend/knowledge/retriever.py` |
| 数据库模型 | `backend/db/models.py` |
| 梅花算法 | `backend/divination/meihua.py` |
| 六爻算法 | `backend/divination/liuyao.py` + `zhuanggua.py` |
| 八字算法 | `backend/divination/bazi.py` |
| 紫微算法 | `backend/divination/ziwei.py` |
| 前端路由 | `frontend/src/App.tsx` |
| 对话主控 | `frontend/src/components/chat/ChatContainer.tsx` |
| 占卜页面 | `frontend/src/pages/Divination.tsx` |
| Electron 主进程 | `frontend/electron/main.js` |
| 知识库目录 | `knowledge_base/` |
