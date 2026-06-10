# InlineCastModal 双重 Bug 修复

## 用户反馈
档案正确（2002/10/11 路桥区），但 CAST 触发后八字/紫微用到默认值（2000/1/1 北京）

## 根因 (两个 bug叠加)

### Bug 1: 闭包过期 (stale closure)
自动起卦 useEffect 中的 `setTimeout` 捕获了**初始渲染**时的 `castBazi`/`castZiwei` 函数。
此时 `baziData={}` (空对象)→ `baziData.year || 2000` = 2000
此时 `location={lon:116.40}` → 北京
自动填充 useEffect 虽然更新了 state，但 setTimeout 的闭包里还是旧的函数引用。

**修复**: 用 `useRef` 持有最新函数引用 → `castBaziRef.current()`

### Bug 2: castBazi 仍在写档案
`castBazi()` 第185-189行有 `fetch('/chat/profile', {updates: {bazi: data}})`，
每次 CAST 都把错误结果写回 `bazi_json` 列。之前只修了 ProfileFormModal 忘了修这里。

**修复**: 删除这4行。

### Bug 3: localStorage 缓存 castHistory
zustand persist 把旧卜测记录写入了 `localStorage['xuanjian-chat']`，DB清空后前端仍显示。

**修复**: 从 `partialize` 移除 `castHistory`。
