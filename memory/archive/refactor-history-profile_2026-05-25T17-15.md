# 档案/卜测记录重构 + 爻光历史感知 — 修复报告

## 用户反馈
1. 八字不应存档案，应存卜测记录
2. 爻光看不到卜测记录，无法参考历史
3. 卜测记录会重复创建 bazi/ziwei

## 修复

### 1. 八字从档案移除
- `ProfileFormModal.tsx`: 不再发送 `bazi` 到档案 API，仅存 `birth`（原始出生数据）
- `yaoguang.py`: 去掉 bazi 字段的强制展示，仅向后兼容旧档案

### 2. 爻光可访问卜测记录
- `chat.py`: 每次对话前从 `Session` 表拉取最近 10 条卜测记录
- `yaoguang.py`: 新增 `divination_history` 参数，格式化为「卜测记录」章节注入提示词
- LLM 可看到：方法名、日期、所问之事

### 3. bazi/ziwei 去重
- `divination.py`: 同一 method+target_date（出生日）只保留最新一条

### 4. 数据库清空
- `chat_messages`、`sessions`、`user_profiles` 三表已清空

## 文件变更
- `backend/persona/yaoguang.py` — 去 bazi + 新增 history 格式化和注入
- `backend/api/chat.py` — 获取 Session 历史传参 prompt
- `backend/api/divination.py` — bazi/ziwei 去重逻辑
- `frontend/src/components/chat/ProfileFormModal.tsx` — 不存 bazi
