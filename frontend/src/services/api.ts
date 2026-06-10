/**
 * 玄鉴 API 服务层
 * 所有后端通信集中在此，消除各组件直接 fetch 的散落调用
 */

function getApiBase(): string {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.apiBase) {
    return (window as any).electronAPI.apiBase;
  }
  return '/api';
}

export const API_BASE = getApiBase();

export interface AuthUser {
  id: string;
  username: string;
  api_configured: boolean;
  api_base_url?: string;
  api_model?: string;
}

export function getAuthState(): { token: string | null; user: AuthUser | null } {
  try {
    const raw = localStorage.getItem('xuanjian-auth');
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    return { token: parsed.token || null, user: parsed.user || null };
  } catch {
    return { token: null, user: null };
  }
}

export function setAuthState(token: string | null, user: AuthUser | null) {
  if (!token || !user) localStorage.removeItem('xuanjian-auth');
  else localStorage.setItem('xuanjian-auth', JSON.stringify({ token, user }));
}

export function getCurrentUserId(): string {
  return getAuthState().user?.id || 'default';
}

export function authHeaders(): Record<string, string> {
  const token = getAuthState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function withUserParam(path: string): string {
  const userId = getCurrentUserId();
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}user_id=${encodeURIComponent(userId)}`;
}

export async function login(username: string, password: string) {
  const resp = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return resp.json();
}

export async function register(username: string, password: string) {
  const resp = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return resp.json();
}

export async function getMe(): Promise<AuthUser | null> {
  const resp = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
  const data = await resp.json();
  return data.ok ? data.user : null;
}

export async function logout() {
  await fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: authHeaders() }).catch(() => {});
  setAuthState(null, null);
}

export async function saveApiConfig(payload: { base_url?: string; api_key?: string; model?: string }) {
  const resp = await fetch(`${API_BASE}${withUserParam('/auth/api-config')}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return resp.json();
}

// ════════════════════════════════════════
// 占卜 (Divination)
// ════════════════════════════════════════

export interface CastParams {
  method: string;          // meihua | liuyao | bazi | lingqian | ziwei
  sub_method?: string;     // number | time | random
  params?: Record<string, any>;
  preferences?: Array<{ dimension: string; weight: number }>;
  target_date?: string;
  target_start?: string | null;
  target_end?: string | null;
}

export interface CastResult {
  session_id: string;
  hexagram: any;
  initial_message: string;
  target_date: string;
  target_start?: string | null;
  target_end?: string | null;
  created_at: string;
  created_timestamp: number;
  effective_timestamp: number;
}

export async function castDivination(payload: CastParams): Promise<CastResult> {
  const resp = await fetch(`${API_BASE}/divination/cast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ user_id: getCurrentUserId(), ...payload }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`起卦失败 (${resp.status}): ${errText}`);
  }
  return resp.json();
}

export async function getXingyao(): Promise<{ ok: boolean; stars: Record<string, any> }> {
  const resp = await fetch(`${API_BASE}/divination/xingyao`);
  return resp.json();
}

// ════════════════════════════════════════
// 对话 (Chat)
// ════════════════════════════════════════

export interface ChatProfile {
  name?: string;
  birth?: { year: number; month: number; day: number; hour: number; minute: number; gender: number; lon: number; lat: number; locationName: string };
  occupation?: string;
  hobbies?: string;
  goals?: string;
  relationship?: string;
  related_persons?: Array<{
    id: number; name: string; relationship: string;
    birth?: any; notes?: string;
  }>;
}

export interface ChatConversationSummary {
  id: string;
  title: string;
  method: string;
  preview: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface PersistedChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'divination';
  content: string;
  timestamp: number;
}

export interface ChatConversationDetail {
  id: string;
  title: string;
  method: string;
  messages: PersistedChatMessage[];
  created_at: string;
  updated_at: string;
}

export async function getProfile(): Promise<ChatProfile | null> {
  try {
    const resp = await fetch(`${API_BASE}${withUserParam('/chat/profile')}`, { headers: authHeaders() });
    const data = await resp.json();
    if (data.ok && data.profile && Object.keys(data.profile).length > 0) {
      return data.profile;
    }
    return null;
  } catch { return null; }
}

export async function getIntro(userId = getCurrentUserId()): Promise<{ ok: boolean; message: string; show_profile_form: boolean; has_profile: boolean }> {
  const resp = await fetch(`${API_BASE}/chat/intro?user_id=${encodeURIComponent(userId)}`, { headers: authHeaders() });
  return resp.json();
}

export async function saveProfile(updates: Record<string, any>, userId = getCurrentUserId()) {
  const resp = await fetch(`${API_BASE}/chat/profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ user_id: userId, updates }),
  });
  return resp.json();
}

export async function deleteProfile(userId = getCurrentUserId()) {
  const resp = await fetch(`${API_BASE}/chat/profile?user_id=${encodeURIComponent(userId)}`, { method: 'DELETE', headers: authHeaders() });
  return resp.json();
}

export async function listChatConversations(limit = 30): Promise<ChatConversationSummary[]> {
  const resp = await fetch(`${API_BASE}${withUserParam(`/chat/conversations?limit=${limit}`)}`, { headers: authHeaders() });
  const data = await resp.json();
  return data.ok ? data.conversations || [] : [];
}

export async function getLatestChatConversation(): Promise<ChatConversationDetail | null> {
  const resp = await fetch(`${API_BASE}${withUserParam('/chat/conversations/latest')}`, { headers: authHeaders() });
  const data = await resp.json();
  return data.ok ? data.conversation || null : null;
}

export async function getChatConversation(sessionId: string): Promise<ChatConversationDetail | null> {
  const resp = await fetch(`${API_BASE}${withUserParam(`/chat/conversations/${sessionId}`)}`, { headers: authHeaders() });
  const data = await resp.json();
  return data.ok ? data.conversation || null : null;
}

export async function deleteChatConversation(sessionId: string): Promise<{ ok: boolean }> {
  const resp = await fetch(`${API_BASE}${withUserParam(`/chat/conversations/${sessionId}`)}`, { method: 'DELETE', headers: authHeaders() });
  return resp.json();
}

// ════════════════════════════════════════
// 关联人员
// ════════════════════════════════════════

export async function getRelatedPersons(userId = getCurrentUserId()) {
  const resp = await fetch(`${API_BASE}/chat/profile/related?user_id=${encodeURIComponent(userId)}`, { headers: authHeaders() });
  const data = await resp.json();
  return data.ok ? data.persons : [];
}

export async function addRelatedPerson(payload: { name: string; relationship: string; birth?: any; notes?: string }) {
  const resp = await fetch(`${API_BASE}/chat/profile/related`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ user_id: getCurrentUserId(), ...payload }),
  });
  return resp.json();
}

export async function updateRelatedPerson(personId: number, payload: Partial<{ name: string; relationship: string; birth: any; notes: string }>) {
  const resp = await fetch(`${API_BASE}${withUserParam(`/chat/profile/related/${personId}`)}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return resp.json();
}

export async function deleteRelatedPerson(personId: number) {
  const resp = await fetch(`${API_BASE}${withUserParam(`/chat/profile/related/${personId}`)}`, { method: 'DELETE', headers: authHeaders() });
  return resp.json();
}

// ════════════════════════════════════════
// 聊天流式
// ════════════════════════════════════════

export async function streamChat(
  payload: { session_id: string | null; message: string; history?: Array<{ role: string; content: string }> },
  onToken: (token: string) => void,
): Promise<{ cast_trigger?: string; action?: any; quality_check?: any; session_id?: string }> {
  const resp = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ user_id: getCurrentUserId(), ...payload }),
  });
  if (!resp.ok) throw new Error('AI 响应失败');

  const reader = resp.body?.getReader();
  if (!reader) throw new Error('无法读取响应流');

  const decoder = new TextDecoder();
  let buffer = '';
  let castTrigger: string | undefined;
  let action: any;
  let qualityCheck: any;
  let sessionId: string | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const parsed = JSON.parse(data);
        if (parsed.token) onToken(parsed.token);
        if (parsed.session_id) sessionId = parsed.session_id;
        if (parsed.done && parsed.action) action = parsed.action;
        if (parsed.done && parsed.quality_check) qualityCheck = parsed.quality_check;
        if (parsed.done && parsed.cast_trigger) castTrigger = parsed.cast_trigger;
      } catch { /* malformed chunk */ }
    }
  }
  return { cast_trigger: castTrigger, action, quality_check: qualityCheck, session_id: sessionId };
}

// ════════════════════════════════════════
// 历史记录
// ════════════════════════════════════════

export async function getHistorySessions(limit = 50, method?: string) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (method) params.set('method', method);
  params.set('user_id', getCurrentUserId());
  const resp = await fetch(`${API_BASE}/history/sessions?${params}`, { headers: authHeaders() });
  return resp.json();
}

export async function getCalendar(year: number, month: number) {
  const resp = await fetch(`${API_BASE}/history/calendar?year=${year}&month=${month}&user_id=${encodeURIComponent(getCurrentUserId())}`, { headers: authHeaders() });
  return resp.json();
}

// ════════════════════════════════════════
// 系统
// ════════════════════════════════════════

export async function healthCheck(): Promise<boolean> {
  try {
    const resp = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(3000) });
    return resp.ok;
  } catch { return false; }
}
