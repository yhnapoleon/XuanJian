# 起卦入口重复分析

> 问题: ChatContainer (InlineCastModal) 和 Divination 页面各有一套起卦逻辑

---

## 1. 双入口对比

| 维度 | InlineCastModal (chat) | Divination 页面 |
|------|----------------------|-----------------|
| 文件 | `components/chat/InlineCastModal.tsx` | `pages/Divination.tsx` |
| 触发方式 | LLM 输出 `{{CAST:method}}` 标记 | 用户点击导航栏「占卜」 |
| 状态管理 | 本地 useState (phase/subMethod/numbers/...) | zustand divinationStore (step/method/subMethod/params/...) |
| 调用钩子 | **不使用** `useDivination` | **使用** `useDivination` |
| 调用端点 | 直接 `fetch()` 到同一端点 | 通过 `useDivination.cast()` |
| 结果存储 | `addCastHistory()` 存入 chatStore | `store.setHexagram()` 存入 divinationStore |
| 展示方式 | CastResultCard（对话气泡内） | HexagramDisplay/LiuyaoDisplay/BaziDisplay（全页面） |
| 对话能力 | 无独立对话（挂载在 ChatContainer） | 有独立解卦对话区 + SSE 流式 |
| 出生预填 | 有（从档案自动预填） | 无（用户手动填写） |
| 紫微学派 | 无 UI（`setZiweiSchool`） | 有（ZiweiInput 含派别选择器） |

## 2. 调用分析

### 2.1 它们调用的是同一个后端端点

```
InlineCastModal:
  POST /api/divination/cast  { method, sub_method, params, target_date }

useDivination.cast():
  POST /api/divination/cast  { method, sub_method, params, preferences }
```

唯一差异：useDivination 额外传 `preferences`。

### 2.2 参数构建路径对比

**InlineCastModal**：
```typescript
// 梅花易数
const castMeihua = async () => {
  const params: any = {};
  if (subMethod === 'number') {
    params.num1 = numbers.num1; params.num2 = numbers.num2; params.num3 = numbers.num3;
  }
  // fetch() 调用...
  const data = await resp.json();
  setPhase('done');
  addCastHistory({...});
}
```

**useDivination.cast()**：
```typescript
const cast = useCallback(async () => {
  const { method, subMethod, params, preferences } = useDivinationStore.getState();
  const resp = await fetch(`${base}/divination/cast`, {
    body: JSON.stringify({ method, sub_method: subMethod, params, preferences }),
  });
  const data = await resp.json();
  store.setSessionId(data.session_id);
  store.setHexagram(data.hexagram);
  chat.addMessage({...});
  return data;
}, []);
```

### 2.3 关键差异

| 差异点 | InlineCastModal | Divination/useDivination |
|--------|----------------|-------------------------|
| **方法分支** | 每个方法有独立函数（castMeihua, castLingqian, castBazi, castZiwei, castLiuyao） | 统一通过 divinationStore.params |
| **动画控制** | 内置 phase 状态机（'input' → 'animating' → 'astro'/'done'） | 由父组件 Divination.tsx 的 step 状态控制 |
| **历史写入** | `addCastHistory()` → chatStore | `chat.addMessage({...})` → chatStore |
| **自动起卦** | bazi/ziwei 有出生数据时自动触发 | 无自动触发，用户手动确认 |
| **星曜知识** | 紫微起卦后额外请求 `/divination/xingyao` | 无额外请求 |

## 3. 重复代码识别

以下逻辑在两个入口中**完全相同**：

1. **fetch 调用格式**：POST `/api/divination/cast` + Content-Type: application/json
2. **响应解析**：`await resp.json()` → 获取 session_id + hexagram
3. **错误处理**：try/catch → 显示错误消息或回调 onCancel
4. **target_date 生成**：`new Date().toISOString().slice(0, 10)`（InlineCastModal）vs 无传（useDivination 让后端默认 today）

## 4. 哪个是对的？

**两个都是对的，但场景不同。**

- **InlineCastModal** 是为 **Chat 内嵌入** 设计的
  - 优势：自动预填出生数据、自动起卦、动画流畅
  - 劣势：代码自包含，与 divinationStore 隔离，维护成本高

- **Divination 页面** 是为 **独立占卜流程** 设计的
  - 优势：完整的 step 流程、useDivination 复用、偏好系统
  - 劣势：缺少出生预填、缺少自动起卦

## 5. 建议方案

### 方案 A：重构 useDivination 以支持双场景（推荐）

```typescript
// hooks/useDivination.ts 扩展
const cast = useCallback(async (inlineParams?: Record<string, any>) => {
  let method: string, subMethod: string, params: any, preferences: any;
  
  if (inlineParams) {
    // 从 InlineCastModal 传入
    method = inlineParams.method;
    subMethod = inlineParams.sub_method || 'random';
    params = inlineParams.params || {};
    preferences = inlineParams.preferences || [];
  } else {
    // 从 divinationStore 读取（原始行为）
    const state = useDivinationStore.getState();
    method = state.method;
    subMethod = state.subMethod;
    params = state.params;
    preferences = state.preferences;
  }
  
  // 统一的 fetch 逻辑
  const resp = await fetch(`${base}/divination/cast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      method, sub_method: subMethod, params, preferences,
      target_date: inlineParams?.target_date || undefined,
    }),
  });
  
  const data = await resp.json();
  
  // 如果是从 modal 调用，不更新 store
  if (!inlineParams) {
    store.setSessionId(data.session_id);
    store.setHexagram(data.hexagram);
    chat.addMessage({...});
  }
  
  return data;
}, []);
```

然后 InlineCastModal 改为调用 `useDivination().cast(inlineParams)`。

**优点**：消除重复，统一调用路径，保持向后兼容
**缺点**：需要对 InlineCastModal 做较多修改

### 方案 B：InlineCastModal 改为使用 useDivination（简单）

```typescript
// InlineCastModal 中
const { cast } = useDivination();

const castMeihua = async () => {
  const state = useDivinationStore.getState();
  state.setMethod('meihua');
  state.setSubMethod(subMethod);
  state.setParams({ num1, num2, num3 });
  
  const data = await cast();
  addCastHistory({...});
};
```

**优点**：改动小，复用 hook
**缺点**：InlineCastModal 与 divinationStore 耦合，可能产生副作用

### 方案 C：退出 InlineCastModal，统一跳转 Divination 页面

Chat 检测 `{{CAST:method}}` → 携带 data + birth 参数跳转 `/divination?method=ziwei&prefill=1`

**优点**：消除整个 InlineCastModal 组件（~480行），彻底无重复
**缺点**：用户体验变差（从聊天页跳走），失去内嵌起卦的沉浸感

---

## 6. 建议决策

**推荐方案 A**：重构 `useDivination` 以支持传入参数，InlineCastModal 通过 hook 调用。

工作量估算：
- 修改 `hooks/useDivination.ts`：+15 行
- 修改 `components/chat/InlineCastModal.tsx`：替换 5 个 fetch 块 → 调用 hook
- 预计总改动：~60 行
- 风险：低（useDivination 的 store 写入由 `inlineParams` 条件控制，不影响 Divination 页面原流程）
