# 玄鉴卜测记录日历改造 — 完成总结

**时间：** 2026-05-25 14:19 ~ 15:XX
**目标：** 每条卜测记录有 target_date，历史页支持农历/公历双历日历视图 + 长期命盘档案

## 改造内容

### 后端（4 文件）

| 文件 | 改动 |
|------|------|
| `db/models.py` | Session 表新增 `target_date`, `target_start`, `target_end` (TEXT) |
| `core/lunar_calendar.py` | **新建** — `solar_to_lunar()`, `get_month_calendar()`, `get_calendar_header()`, 天干地支生肖 |
| `api/history.py` | 新增 `GET /calendar?year=&month=`（月历+农历+记录标记），`GET /by-date/{target_date}`（按日查记录），sessions 列表返回 target_date 字段 |
| `api/divination.py` | `CastRequest` 新增 `target_date/start/end` 字段，session 保存时写入；缺省为今天 |

### 前端（5 文件）

| 文件 | 改动 |
|------|------|
| `src/main.tsx` | 包裹 `<BrowserRouter>` |
| `src/App.tsx` | 路由：`/` → ChatContainer, `/divination` → Divination, `/history` → History |
| `src/components/history/CalendarView.tsx` | **新建** — 月历组件，7×6 网格，农历日标注、公历日数、今日金框、有记录日期带金点，点击侧栏展开当日记录 |
| `src/pages/History.tsx` | **重写** — 双 Tab：📅卜测日历（transient: meihua/liuyao/lingqian）+ 📋命盘档案（permanent: bazi/ziwei），档案支持展开详情 |
| `src/components/chat/InlineCastModal.tsx` | 5 个 cast 方法均向 `/divination/cast` 传递 `target_date`（瞬态方法用当天，bazi/ziwei 用出生日期） |

## 日历行为
- **瞬态方法**（梅花/六爻/灵签）：出现在日历上，target_date = 测算当天
- **永久方法**（八字/紫微）：不出现在日历，只在「命盘档案」tab 显示，target_date = 出生日期
- 日历支持前后翻月，顶部显示干支纪年和农历月
- 空白格子为上月/下月日期

## 数据刷新
- 旧 DB 已删除（schema 变更），后续所有测算自动写入 target_date
