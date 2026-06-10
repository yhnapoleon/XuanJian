# Psychology 模块未集成分析

> 问题: `backend/psychology/cold_reading.py` 代码已完整但未接入对话流

---

## 1. 模块现状

`cold_reading.py` 提供了四个核心能力：

| 能力 | 函数 | 说明 |
|------|------|------|
| 冷读话术库 | `get_cold_reading(dimension, **kwargs)` | 按维度（通用/事业/感情/财运/健康）随机取模板话术 |
| 追问策略 | `get_followup(strategy, **kwargs)` | 5种追问模式：探索、反思、深入、挑战、收束 |
| 方向提示 | `generate_direction_hints(preferences)` | 根据用户偏好生成追问方向 |
| 画像摘要 | `build_user_profile_summary(history)` | 从历史对话提取关键词统计 |

## 2. 为什么未集成

经过代码审查，`chat.py`（核心对话 API）中**完全没有 import psychology**。原因分析：

### 2.1 架构设计意图
- 冷读话术库中的模板是**带占位符的**（如 `{strong_trait}`、`{soft_trait}`、`{a}`、`{b}`）
- 这些占位符需要**根据具体卦象/星盘结果来填充**
- 如果直接在 system prompt 中硬塞完整话术，LLM 可能滥用，导致回复套路化

### 2.2 当前对话流的替代实现
当前对话人格系统（`persona/yaoguang.py`）已经内置了部分心理引导：
- 爻光人格的对话行为准则（第4条）要求主动推荐占卜
- 占卜推荐引擎（`recommend_method`）根据关键词匹配推荐适配方
- 档案更新检测自动追踪用户状态变化

这些已经覆盖了**引导用户到合适占卜法**的路径，但缺少**解卦后的深层追问**。

### 2.3 集成风险
如果直接注入 system prompt，存在以下问题：
1. **模板与上下文脱节**：`{strong_trait}` 等占位符需要 LLM 从卦象中自行提取，准确度无法保证
2. **过度使用风险**：LLM 可能频繁套用冷读话术，破坏爻光的自然对话风格
3. **额外 token 消耗**：5 个维度的完整话术库注入 system prompt 会显著增加 token 开销

## 3. 建议集成方案

### 方案 A：Post-Cast System Prompt 注入（推荐，低成本）

在 chat.py 的 `chat_stream()` 中，仅当**刚完成占卜**时，注入冷读相关资料：

```python
# 在 step 6.5（RAG 检索之后）添加：
if div_history and recent_divs:
    from psychology.cold_reading import generate_direction_hints, get_followup
    dim = div_history[0].get('method', 'general')
    hints = generate_direction_hints(preferences)
    
    cold_reading_prompt = (
        "\n\n## 心理引导策略\n"
        "以下追问策略供参考，请在自然对话中灵活运用，不要机械套用：\n"
        f"- 追问方向提示：{hints}\n"
        "- 追问模式：先探索(explore)理解 → 再反射(reflect)确认 → 最后收束(close)给行动建议\n"
        "- 冷读原则：基于卦象实际信息做推断，不做无根据的猜测\n"
    )
    messages.append({"role": "system", "content": cold_reading_prompt})
```

**优点**：不破坏现有对话流，仅在占卜后才激活心理引导
**缺点**：需按维度匹配话术，适配工作量中等

### 方案 B：LLM 辅助模板填充（高精度，高成本）

新增一个轻量 API 调用，在解卦前先用 LLM 填充冷读模板：

```python
# 先用小 prompt 让 LLM 填充模板
filled = await llm.chat([{
    "role": "system",
    "content": "根据以下卦象结果，填充冷读模板的占位符。只返回JSON。"
}, {
    "role": "user", 
    "content": f"卦象: {hexagram_data}\n模板: {template}\n-> JSON with filled placeholders"
}])
```

**优点**：精准度高，占位符正确填充
**缺点**：额外 API 调用，延迟增加 1-3 秒

### 方案 C：保留现状，Phase 2 重做（推荐给进度优先）

当前爻光人格的对话行为准则已经足够支撑第一版产品。冷读策略是一个「锦上添花」的功能：
- 对解卦质量没有直接影响
- 用户更关心的是卦象算法的准确性和解读的专业性
- 可在 Phase 2 引入 Embedding 语义搜索时一并重构

---

## 4. 当前代码质量评估

| 维度 | 评分 | 说明 |
|------|------|------|
| 代码结构 | ⭐⭐⭐⭐ | 清晰的维度分类，模板化设计 |
| 可集成性 | ⭐⭐⭐ | 需要适配 chat.py 的消息构建流程 |
| 模板质量 | ⭐⭐⭐⭐ | 中文自然流畅，有卦象关联 |
| 覆盖度 | ⭐⭐⭐ | 5个基础维度，缺少学业、家庭等细分 |

**结论**：该模块代码质量良好，不集成的决定是合理的工程 trade-off。建议 Phase 2 按方案 A 集成。
