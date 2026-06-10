# 爻光档案自动取数 — 修复报告

## 问题
爻光不会自动使用档案中的出生数据来算八字/紫微，即使档案已录入，仍让用户手动输入。

## 根因
1. `yaoguang.py` 提示词没有包含 `birth` 出生原始数据（只显示了算好的八字字符串）
2. 提示词没有明确指示 LLM「直接使用档案数据触发 CAST」
3. 键名不匹配：代码用 `location`/`longitude`，实际存储用 `locationName`/`lon`

## 修复
1. **提示词注入出生数据**：`build_system_prompt()` 将 `birth` 字段格式化为出生信息行（含年月日时分、地点经纬度、性别）
2. **明确行为准则**：添加「⚠️ 八字/紫微自动取数」规则，LLM 被指示**直接输出 CAST 标记**，不要问用户出生日期
3. **前端自动起卦**：`InlineCastModal.tsx` 新增 `useEffect`，有 `birthData` 时自动调用 `castBazi()`/`castZiwei()`（600ms 延迟）
4. **键名兼容**：`locationName`/`lon` + `location`/`longitude` 双键 fallback

## 文件变更
- `backend/persona/yaoguang.py` — prompt 含 birth 数据 + 自动取数规则 + 键名修复
- `frontend/src/components/chat/InlineCastModal.tsx` — 自动起卦 useEffect
