import { useRef, useCallback, useEffect, useState } from 'react';
import { useChatStore } from '../../stores/chatStore';
import {
  getProfile,
  saveProfile,
  deleteProfile,
  getIntro,
  getHistorySessions,
  streamChat,
  listChatConversations,
  getLatestChatConversation,
  getChatConversation,
  deleteChatConversation,
  type ChatConversationDetail,
  type ChatConversationSummary,
  type ChatProfile,
} from '../../services/api';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import InlineCastModal from './InlineCastModal';
import ProfileFormModal from './ProfileFormModal';
import CastSidebar from './CastSidebar';
import RelatedPersonsCard from './RelatedPersonsCard';
import YaoguangStage from './YaoguangStage';
import QiongguanArray from './QiongguanArray';

const STAGE_LINES: Record<string, Record<string, string[]>> = {
  start: {
    meihua: [
      '梅花易数不嫌题小，妙处正在一念起时。',
      '先取数，再取象。心念一起，卦就有了门。',
      '梅花看的是触机。你刚才那一问，已经入阵了。',
    ],
    liuyao: [
      '铜钱要落六回。你只管问，爻老板替你看世应。',
      '六爻讲究动静分明，先让铜钱把话说完。',
      '世应未分前，别急着站队。阵盘会替你指出主客。',
    ],
    bazi: [
      '四柱排开前，先把时辰放准。差一刻，气象会变。',
      '八字先看日主，再看月令。根基不明，后话都虚。',
      '天干地支都要落座了，别催，命盘最怕手滑。',
    ],
    ziwei: [
      '星盘要慢慢铺开。十二宫一动，许多旧账都会有位置。',
      '命宫、身宫先定，诸星才知道该往哪里站。',
      '紫微看全局，不爱断章取义。让星曜先归位。',
    ],
    lingqian: [
      '签辞不吵人，只把话递到眼前。',
      '抽签前心要定。手若急，签也会跟着乱。',
      '签筒轻响时，别先问吉凶，先问自己到底想听什么。',
    ],
  },
  castDone: {
    meihua: [
      '卦象已成。体用生克先别急着下断，我来细看。',
      '本卦、互卦、变卦都有了，接下来要看气往哪边走。',
      '动爻已经点明关节。此卦的脾气，不算温顺。',
    ],
    liuyao: [
      '六爻已定，动静有别。铜钱这回倒是说得干脆。',
      '世应排开，六亲入位。现在可以看谁在用力了。',
      '动爻既出，事情就不算死局。让我看看它往哪儿变。',
    ],
    bazi: [
      '四柱排好了。日主、格局、寒暖，先从根上看。',
      '年、月、日、时皆已落定。命盘先看骨架，再看气色。',
      '日主坐定，十神也各有位置。接下来要分轻重。',
    ],
    ziwei: [
      '星曜归宫。命身既定，盘里的脉络就清楚多了。',
      '十二宫已排开，四化也有了去处。好，星盘开始说话。',
      '主星落宫，辅曜相随。此盘要从结构看，不宜只盯一宫。',
    ],
    lingqian: [
      '签已出。好坏先放一旁，辞中有路。',
      '签辞到手，先听它怎么绕开直话。',
      '这一签不急着断吉凶，得看它对你的问题指向哪里。',
    ],
  },
  interpreting: {
    meihua: [
      '我在看动爻与体用，等我把象意收束成话。',
      '体用关系还在转，若只看卦名，容易看偏。',
      '象意很多，我先把最贴你问题的那条挑出来。',
    ],
    liuyao: [
      '世应、六亲、动爻都在阵里，稍等。',
      '用神要先找准。找错了，后面说得再漂亮也没用。',
      '月日扶抑、动变冲合，都得过一遍。',
    ],
    bazi: [
      '旺衰与调候正在对照，别急，这一步要稳。',
      '我在看格局有没有成气，也看哪里太过、哪里不及。',
      '命盘不是一句强弱能说完的，寒暖燥湿也要算账。',
    ],
    ziwei: [
      '十二宫和四化正在合参，星盘不喜欢被催。',
      '我在看命迁财官的联动，单宫漂亮不代表全局稳。',
      '四化像水流，星曜像石。要看水怎么绕过石头。',
    ],
    lingqian: [
      '签辞要照进你的问题里，才算真的解完。',
      '我在把签意和你所问对齐，别让空泛的话蒙混过关。',
      '签文短，但能拐弯。让我把它拐到明处。',
    ],
  },
  done: {
    meihua: [
      '解完了。此卦不只看吉凶，也看你下一步怎么落子。',
      '卦意已明。若要改势，先从动爻所指处下手。',
      '看完此卦，别只记结论，也记住它提醒你的时机。',
    ],
    liuyao: [
      '解完了。爻辞有锋芒，但路并非只有一条。',
      '六爻已解。世应之间的距离，往往就是行动的余地。',
      '此卦讲完了。铜钱说的是势，你做的是选择。',
    ],
    bazi: [
      '解完了。命盘说的是势，不是把人钉死的钉子。',
      '命局看完了。顺势不是认命，是知道哪里省力。',
      '四柱讲的是底色。画怎么落笔，还在你手里。',
    ],
    ziwei: [
      '解完了。星曜讲格局，人还是要自己走路。',
      '星盘讲完了。宫位有分野，人生却不是格子。',
      '这盘已收束。记住重点，别被星曜名字吓住。',
    ],
    lingqian: [
      '解完了。签中话短，余味倒长。',
      '签意已明。它不替你走路，只替你点灯。',
      '这一签就到这里。若心里还有回声，那才是它真正的用处。',
    ],
  },
};

function stageLine(kind: keyof typeof STAGE_LINES, method: string) {
  const lines = STAGE_LINES[kind][method] || ['穷观阵转得正稳，稍等片刻。'];
  return lines[Math.floor(Math.random() * lines.length)];
}

function normalizePersistedMessageContent(content: string): string {
  if (!content?.includes('<XUANJIAN_CAST_RESULT>')) return content || '';
  const match = content.match(/<XUANJIAN_CAST_RESULT>\s*([\s\S]*?)\s*<\/XUANJIAN_CAST_RESULT>/);
  if (!match) return '（已将占卜结果发给爻光解读）';
  try {
    const payload = JSON.parse(match[1]);
    const label = [payload.method_label, payload.school_label].filter(Boolean).join(' · ') || '占卜结果';
    const parts = [`（已将${label}发给爻光解读）`];
    if (payload.question) parts.push(`问题：${payload.question}`);
    if (payload.summary) parts.push(payload.summary);
    return parts.join('\n');
  } catch {
    return '（已将占卜结果发给爻光解读）';
  }
}

export default function ChatContainer() {
  const {
    messages, addMessage, setMessages, sessionId, setSessionId,
    isLoading, setStreaming, castActive, setCastActive,
    clearChat, castHistory, sidebarOpen, setSidebarOpen, userStats,
  } = useChatStore();

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [pendingCastMethod, setPendingCastMethod] = useState<string | null>(null);
  const [pendingCastPrefill, setPendingCastPrefill] = useState<any>(null);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [introFetched, setIntroFetched] = useState(false);
  const [conversationHydrated, setConversationHydrated] = useState(false);
  const [conversationTitle, setConversationTitle] = useState('新对话');
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
  const [showConversationMenu, setShowConversationMenu] = useState(false);
  const [userProfile, setUserProfile] = useState<ChatProfile | null>(null);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [showRelatedPanel, setShowRelatedPanel] = useState(false);
  const [stageMethod, setStageMethod] = useState<string | null>(null);
  const [stageBubble, setStageBubble] = useState<string | undefined>();
  const stageBubbleTimerRef = useRef<number | null>(null);

  const showStageBubble = useCallback((text?: string, ttlMs?: number) => {
    if (stageBubbleTimerRef.current) {
      window.clearTimeout(stageBubbleTimerRef.current);
      stageBubbleTimerRef.current = null;
    }
    setStageBubble(text);
    if (text && ttlMs) {
      stageBubbleTimerRef.current = window.setTimeout(() => {
        setStageBubble(undefined);
        stageBubbleTimerRef.current = null;
      }, ttlMs);
    }
  }, []);

  useEffect(() => () => {
    if (stageBubbleTimerRef.current) window.clearTimeout(stageBubbleTimerRef.current);
  }, []);

  const openCastModal = (method: string | null, prefill: any = null) => {
    setPendingCastPrefill(prefill);
    setPendingCastMethod(method);
    setStageMethod(method);
    showStageBubble(method ? stageLine('start', method) : undefined);
  };

  const scrollToBottom = useCallback(() => {
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages]);

  // ════════════════════════════════════════
  //  档案加载
  // ════════════════════════════════════════

  const loadProfile = async () => {
    const profile = await getProfile();
    if (profile) {
      setUserProfile(profile);
      if (profile.birth) {
        useChatStore.getState().updateUserStats({ birth: profile.birth, name: profile.name });
      }
    }
  };

  // 占测历史加载
  const loadCastHistoryFromDB = async () => {
    const sessions = await getHistorySessions(100);
    if (!Array.isArray(sessions)) return;
    const entries = sessions.map((s: any) => {
      const h = s.hexagram || {};
      let label = s.method;
      if (s.method === 'meihua' || s.method === 'liuyao') {
        label = h.ben_gua?.name || '卦';
      } else if (s.method === 'bazi') {
        const p = h.pillars?.[2];
        label = p ? `日主${p.gan}${p.zhi}·${h.ri_zhu_wx || ''}` : '八字';
      } else if (s.method === 'lingqian') {
        label = h.name || '签';
      } else if (s.method === 'ziwei') {
        const mg = h.ming_gong || {};
        label = `命宫${mg.tg || ''}${mg.dz || ''}`;
      }
      return {
        id: `cast_db_${s.id}`,
        dbId: s.id,
        method: s.method,
        label,
        result: { hexagram: h },
        timestamp: s.created_timestamp || new Date(s.created_at).getTime(),
        targetDate: s.target_date,
        targetStart: s.target_start,
        targetEnd: s.target_end,
      };
    });
    useChatStore.getState().replaceCastHistory(entries);
  };

  useEffect(() => { loadProfile(); loadCastHistoryFromDB(); }, []);

  const loadConversationList = async () => {
    const list = await listChatConversations(30);
    setConversations(list);
  };

  const applyConversation = (conversation: ChatConversationDetail) => {
    setSessionId(conversation.id);
    setConversationTitle(conversation.title || '新对话');
    setMessages((conversation.messages || []).map((m) => ({
      id: m.id,
      role: m.role,
      content: normalizePersistedMessageContent(m.content),
      html: /<[a-z][\s\S]*>/i.test(normalizePersistedMessageContent(m.content) || ''),
      timestamp: m.timestamp || Date.now(),
    })));
    setIntroFetched(true);
  };

  useEffect(() => {
    let alive = true;
    const restoreConversation = async () => {
      try {
        const savedSessionId = useChatStore.getState().sessionId;
        let conversation = savedSessionId ? await getChatConversation(savedSessionId) : null;
        if (!conversation) conversation = await getLatestChatConversation();
        if (alive && conversation && conversation.messages?.length) {
          applyConversation(conversation);
        }
        if (alive) await loadConversationList();
      } catch {
        /* 后端不可用时保留本地空态，稍后走开场白兜底 */
      } finally {
        if (alive) setConversationHydrated(true);
      }
    };
    restoreConversation();
    return () => { alive = false; };
  }, []);

  // ════════════════════════════════════════
  //  开场白
  // ════════════════════════════════════════

  useEffect(() => {
    if (conversationHydrated && !introFetched && messages.length === 0) {
      setIntroFetched(true);
      fetchIntro();
    }
  }, [messages.length, introFetched, conversationHydrated]);

  const fetchIntro = async () => {
    try {
      const data = await getIntro();
      if (data.ok && data.message) addMessage({ role: 'assistant', content: data.message, html: true });
    } catch {
      addMessage({ role: 'assistant', content: '<p>「我是爻光，仙舟『玉阙』的戎韬将军——你就同他人一样，叫我『爻老板』吧。」</p>', html: true });
    }
  };

  // ════════════════════════════════════════
  //  核心对话流
  // ════════════════════════════════════════

  const handleSend = async (message: string) => {
    setStageMethod(null);
    showStageBubble('……');
    let triggeredMethod: string | null = null;
    const history = useChatStore.getState().messages
      .filter(m => (m.role === 'user' || m.role === 'assistant') && m.content?.trim())
      .map(m => ({ role: m.role, content: m.content }));

    addMessage({ role: 'user', content: message });
    const assistantId = addMessage({ role: 'assistant', content: '' });
    setStreaming(assistantId);
    let fullText = '';

    try {
      const { cast_trigger, action, session_id } = await streamChat(
        { session_id: sessionId, message, history },
        (token) => {
          fullText += token;
          useChatStore.getState().appendStreamToken(assistantId, token);
        },
      );
      if (session_id) {
        setSessionId(session_id);
        if (conversationTitle === '新对话') setConversationTitle(message.slice(0, 32));
      }
      const actionMethod = action?.type === 'open_cast_component' ? action.method : undefined;
      const triggerMethod = cast_trigger || actionMethod;
      if (triggerMethod) {
        triggeredMethod = triggerMethod;
        setStageMethod(triggerMethod);
        showStageBubble(stageLine('start', triggerMethod));
        openCastModal(triggerMethod, action?.type === 'open_cast_component' ? action.prefill || null : null);
        useChatStore.setState(s => ({
          messages: s.messages.map(m => m.id === assistantId ? { ...m, castTrigger: triggerMethod } : m),
        }));
      }
    } catch {
      useChatStore.getState().appendStreamToken(assistantId, '\n\n（穷观阵信号中断…请稍后再试）');
      showStageBubble('信号断了一瞬。别急，爻老板再接一次阵。', 12000);
    }

    // 清洗 CAST 标记
    try {
      if (fullText) {
        const castMatch = fullText.match(/\{?\{CAST:(meihua|liuyao|bazi|lingqian|ziwei)\}\}?/);
        const cleanText = castMatch ? fullText.substring(0, castMatch.index!).trim() : fullText.trim();
        const hasHtml = /<[a-z][\s\S]*>/i.test(cleanText);
        useChatStore.setState(s => ({
          messages: s.messages.map(m =>
            m.id === assistantId ? { ...m, content: cleanText || m.content, html: hasHtml } : m
          ),
        }));
      }
    } catch { /* */ }

    setStreaming(null);
    if (!triggeredMethod) showStageBubble(undefined);
    loadConversationList();
    scrollToBottom();
  };

  // ════════════════════════════════════════
  //  起卦结果处理
  // ════════════════════════════════════════

  const buildHexaMessage = (result: any, method: string) => {
    if (method === 'meihua') {
      const h = result.hexagram;
      return `起卦得「${h.ben_gua?.name}」(${h.ben_gua?.symbol})，动爻第${h.dong_yao?.join('、')}爻，之卦「${h.bian_gua?.name}」，互卦「${h.hu_gua?.name}」。${result.initial_message || ''}`;
    }
    if (method === 'liuyao') {
      const h = result.hexagram, zg = h.zhuanggua;
      let msg = `本卦「${h.ben_gua?.name}」(${h.ben_gua?.symbol})，之卦「${h.bian_gua?.name}」(${h.bian_gua?.symbol})，动爻第${h.dong_yao?.join('、')}爻。`;
      if (zg) msg += ` 纳甲：${zg.lines?.map((l: any) => `${l.gan}${l.zhi}(${l.liuqin})`).join('、')}。世爻${zg.shi_yao}，应爻${zg.ying_yao}。`;
      return msg;
    }
    if (method === 'bazi') {
      const b = result.hexagram, ps = b.pillars || [];
      let msg = `八字排盘：${ps.map((p: any) => `${p.gan}${p.zhi}`).join(' ')}，日主${b.ri_zhu}(${b.ri_zhu_wx}${b.ri_zhu_yy || ''})，生肖${b.shengxiao}。`;
      if (b.dayun) msg += ` 大运${b.dayun.direction}，${b.dayun.start_age}岁起运：${b.dayun.steps?.slice(0, 4).map((s: any) => `${s.gan}${s.zhi}`).join('→')}。`;
      if (b.summary) msg += ` 简评：${b.summary}`;
      return msg;
    }
    if (method === 'lingqian') {
      const h = result.hexagram;
      return `抽得${h.qian_no ? `第${h.qian_no}签` : '灵签'}「${h.gua_name || ''}」，${h.yao_line ? `${h.yao_line}：${h.yao_ci || ''}。` : ''}卦辞：${h.gua_ci || ''}。${h.da_xiang || ''}`;
    }
    if (method === 'ziwei') {
      const h = result.hexagram || result, mg = h.ming_gong || {};
      const lines: string[] = [];
      const juNames: Record<number, string> = {2:'水二局',3:'木三局',4:'金四局',5:'土五局',6:'火六局'};
      lines.push('⚠️ 以下是穷观阵计算出的精确星盘数据，请严格按照此数据分析，切勿改动任何星曜名称或宫位。');
      lines.push(`命宫：${mg.tg || ''}${mg.dz || ''}（${mg.nayin || ''} / ${juNames[mg.ju_shu] || ''}） | 身宫：${mg.shen_gong_dz || '?'}`);
      lines.push('');
      for (const p of (h.palaces || [])) {
        const mainStars = (p.main_stars || []).join('、') || '（无主星）';
        const auxStars = (p.aux_stars || []).join('、') || '';
        const sihuaTags = (p.sihua || []).map((s: any) => `${s.star}化${s.type}`).join('、');
        lines.push(`【${p.name}·${p.tg || ''}${p.dz || ''}】主：${mainStars}${auxStars ? ' | 辅：' + auxStars : ''}${sihuaTags ? ' | 化：' + sihuaTags : ''}`);
      }
      if (h.sihua) {
        const sihuaDesc = Object.entries(h.sihua as Record<string, any>).map(([_, v]) => `${v.star}化${v.type}`).join('、');
        lines.push(`\n四化总结：${sihuaDesc}`);
      }
      if (h.wenhua) {
        lines.push(`\n📜 文华指数：${h.wenhua.score}/100（${h.wenhua.level}）——${h.wenhua.level_desc}`);
        (h.wenhua.trends || []).forEach((t: any) => lines.push(`  · ${t.text}`));
      }
      if (h.patterns?.length) lines.push(`\n格局判定：${h.patterns.join('；')}`);
      return lines.join('\n');
    }
    return '';
  };

  const buildCastResultPayload = (result: any, method: string, summary: string) => {
    const hexagram = result?.hexagram || result || {};
    const school = method === 'ziwei' ? (hexagram.school || result?.school || 'zhongzhou') : null;
    const schoolLabels: Record<string, string> = {
      zhongzhou: '中州派',
      sanhe: '三合派',
      feixing: '飞星派',
    };
    const methodLabels: Record<string, string> = {
      meihua: '梅花易数',
      liuyao: '六爻纳甲',
      bazi: '八字排盘',
      lingqian: '灵签',
      ziwei: '紫微斗数',
    };

    return {
      kind: 'divination_result',
      session_id: result?.session_id || sessionId || null,
      method,
      method_label: methodLabels[method] || method,
      school,
      school_label: school ? schoolLabels[school] || school : null,
      question: result?.question || pendingCastPrefill?.question || '',
      summary,
      target_date: result?.target_date || '',
      target_start: result?.target_start || null,
      target_end: result?.target_end || null,
      created_at: result?.created_at || '',
      created_timestamp: result?.created_timestamp || null,
      effective_timestamp: result?.effective_timestamp || null,
      hexagram,
    };
  };

  const buildTaggedCastResultMessage = (result: any, method: string, summary: string) => {
    const payload = buildCastResultPayload(result, method, summary);
    return [
      '<XUANJIAN_CAST_RESULT>',
      JSON.stringify(payload, null, 2),
      '</XUANJIAN_CAST_RESULT>',
      '',
      '穷观阵推演如下：',
      '',
      summary,
      '',
      '请爻光据此为对方详细解读，结合卦辞爻辞给出建议。用 HTML 格式输出卦象、爻辞等关键信息。',
    ].join('\n');
  };

  const handleCastResult = async (result: any, method: string) => {
    setPendingCastMethod(null);
    setPendingCastPrefill(null);
    setCastActive(null);
    setStageMethod(method);
    showStageBubble(stageLine('castDone', method));

    addMessage({ role: 'divination', content: '', castTrigger: method, castResult: result });

    const hexaMsg = buildHexaMessage(result, method);
    const assistantId = addMessage({ role: 'assistant', content: '' });
    setStreaming(assistantId);
    showStageBubble(stageLine('interpreting', method));

    const ctx = useChatStore.getState().messages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const { session_id } = await streamChat(
        {
          session_id: sessionId || undefined,
          message: buildTaggedCastResultMessage(result, method, hexaMsg),
          history: ctx,
        },
        (token) => useChatStore.getState().appendStreamToken(assistantId, token),
      );
      if (session_id) setSessionId(session_id);
    } catch { /* */ }

    setStreaming(null);
    showStageBubble(stageLine('done', method), 35000);
    loadConversationList();
  };

  const handleNewConversation = () => {
    clearChat();
    setSessionId(null);
    setConversationTitle('新对话');
    setShowConversationMenu(false);
    setIntroFetched(false);
    setStageMethod(null);
    showStageBubble(undefined);
  };

  const handleSelectConversation = async (id: string) => {
    const conversation = await getChatConversation(id);
    if (conversation) {
      applyConversation(conversation);
      setShowConversationMenu(false);
      setStageMethod(null);
      showStageBubble(undefined);
      scrollToBottom();
    }
  };

  const handleDeleteCurrentConversation = async () => {
    if (!sessionId) {
      handleNewConversation();
      return;
    }
    await deleteChatConversation(sessionId);
    await loadConversationList();
    const latest = await getLatestChatConversation();
    if (latest && latest.id !== sessionId) {
      applyConversation(latest);
    } else {
      clearChat();
      setSessionId(null);
      setConversationTitle('新对话');
      setIntroFetched(false);
      showStageBubble(undefined);
    }
    setShowConversationMenu(false);
  };

  // ════════════════════════════════════════
  //  档案管理
  // ════════════════════════════════════════

  const handleClearProfile = async () => {
    await deleteProfile();
    setUserProfile(null);
    setShowProfilePanel(false);
    useChatStore.getState().updateUserStats({ birth: undefined, name: undefined, bazi: undefined });
  };

  const handleProfileComplete = async (data: Record<string, any>) => {
    setShowProfileForm(false);
    await saveProfile(data);
    await loadProfile();

    if (data.birth) {
      useChatStore.getState().updateUserStats({ birth: data.birth, name: data.name });
    }

    // 发送系统消息告知爻光
    const assistantId = addMessage({ role: 'assistant', content: '' });
    setStreaming(assistantId);
    showStageBubble('……');
    let triggeredMethod: string | null = null;

    const ctx = useChatStore.getState().messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const { cast_trigger, action } = await streamChat(
        {
          session_id: sessionId || undefined,
          message: '（我刚填完了穷观阵档案，请爻光根据我的信息打个招呼，并看看是否需要推荐占卜。）',
          history: [...ctx, { role: 'assistant', content: '档案已录入穷观阵。' }],
        },
        (token) => useChatStore.getState().appendStreamToken(assistantId, token),
      );
      const triggerMethod = cast_trigger || (action?.type === 'open_cast_component' ? action.method : undefined);
      if (triggerMethod) {
        triggeredMethod = triggerMethod;
        setStageMethod(triggerMethod);
        showStageBubble(stageLine('start', triggerMethod));
        openCastModal(triggerMethod, action?.type === 'open_cast_component' ? action.prefill || null : null);
        useChatStore.setState(s => ({
          messages: s.messages.map(m => m.id === assistantId ? { ...m, castTrigger: triggerMethod } : m),
        }));
      }
    } catch { /* */ }

    setStreaming(null);
    if (!triggeredMethod) showStageBubble(undefined);
  };

  // ════════════════════════════════════════
  //  渲染
  // ════════════════════════════════════════

  const stageMood = pendingCastMethod ? 'summoning' : isLoading && stageMethod ? 'thinking' : messages.length ? 'idle' : 'listening';

  return (
    <div className="relative flex h-[calc(100vh-7.5rem)] min-h-[520px] yaoguang-room max-w-[calc(100vw-0px)] mx-auto overflow-hidden">
    <YaoguangStage
      mood={stageMood}
      method={pendingCastMethod || castActive || stageMethod}
      hasProfile={!!userProfile}
      castCount={castHistory.length}
      bubbleText={isLoading && !stageMethod ? stageBubble || '……' : stageBubble}
    />
    <div className={`chat-panel flex flex-col h-full min-h-0 flex-1 transition-all ${sidebarOpen ? 'mr-80' : ''}`} style={{ maxWidth: '100%' }}>
      {/* 顶栏 */}
      <div className="chat-panel__topbar flex items-center justify-between px-4 py-3 border-b border-ink-border">
        <div className="flex items-center gap-3">
          <img src="/assets/yaoguang/yaoguang-face.png" alt="爻光" className="w-10 h-10 rounded-full ring-2 ring-gold/40 object-cover object-center shadow-lg shadow-gold/10" />
          <div>
            <div className="text-gold text-sm font-bold">爻光 · 戎韬将军</div>
            <div className="text-paper/35 text-xs">
              {conversationTitle} · {userProfile ? `穷观阵已建档 · ${userProfile.name || '...'}` : '穷观阵在线'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-gold/15 bg-black/15 px-2.5 py-1 text-[11px] text-gold/60">
            <QiongguanArray active={!!pendingCastMethod || (isLoading && !!stageMethod)} compact method={pendingCastMethod || castActive || stageMethod} />
            <span>{pendingCastMethod ? '阵式展开' : isLoading && stageMethod ? '观象中' : '穷观阵在线'}</span>
          </div>
          <div className="relative">
            <button
              onClick={() => { setShowConversationMenu(!showConversationMenu); loadConversationList(); }}
              className="text-xs px-2 py-1 rounded-lg bg-[#1a1a2e] border border-ink-border text-paper/50 hover:text-gold hover:border-gold/30 transition-colors"
              title="对话列表"
            >对话</button>
            {showConversationMenu && (
              <div className="absolute top-full right-0 mt-2 w-80 max-h-[70vh] overflow-y-auto bg-[#0f0f2a] border border-gold/30 rounded-xl shadow-2xl z-50 p-2">
                <div className="flex items-center justify-between px-2 py-2 border-b border-ink-border mb-2">
                  <span className="text-gold text-sm font-bold">对话记录</span>
                  <button onClick={handleNewConversation} className="text-xs text-gold/70 hover:text-gold">新对话</button>
                </div>
                {conversations.length === 0 ? (
                  <div className="p-4 text-center text-paper/25 text-sm">暂无历史对话</div>
                ) : (
                  <div className="space-y-1">
                    {conversations.map(c => (
                      <button
                        key={c.id}
                        onClick={() => handleSelectConversation(c.id)}
                        className={`w-full text-left p-2 rounded-lg transition-colors border ${
                          c.id === sessionId
                            ? 'bg-gold/10 border-gold/25'
                            : 'border-transparent hover:bg-white/5'
                        }`}
                      >
                        <div className="text-paper text-xs font-medium truncate">{c.title || '新对话'}</div>
                        <div className="text-paper/25 text-[11px] truncate mt-1">{c.preview || `${c.message_count} 条消息`}</div>
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-ink-border">
                  <button
                    onClick={handleDeleteCurrentConversation}
                    className="w-full text-left text-xs text-red-400/60 hover:text-red-300 px-2 py-2 rounded-lg hover:bg-red-500/10"
                  >
                    删除当前对话
                  </button>
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`text-xs px-2 py-1 rounded-lg transition-colors ${castHistory.length > 0 ? 'bg-gold/10 text-gold/60 hover:bg-gold/20 border border-gold/20' : 'text-paper/20 hover:text-paper/40'}`}
            title="占卜记录"
          >🧿 {castHistory.length > 0 && <span className="ml-0.5">{castHistory.length}</span>}</button>

          <div className="relative">
            <button
              onClick={() => setShowProfilePanel(!showProfilePanel)}
              className={`text-xs px-2 py-1 rounded-lg transition-colors ${userProfile ? 'bg-purple-500/15 text-purple-300 hover:bg-purple-500/25 border border-purple-500/20' : 'text-paper/20 hover:text-paper/40'}`}
              title={userProfile ? '查看穷观阵档案' : '尚未建档'}
            >{userProfile ? '📜 档案' : '⚪ 未建档'}</button>

            {showProfilePanel && userProfile && (
              <div className="absolute top-full right-0 mt-2 w-80 max-h-[70vh] overflow-y-auto bg-[#0f0f2a] border border-gold/30 rounded-xl shadow-2xl z-50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-gold text-sm font-bold">📜 穷观阵档案</h3>
                  <div className="flex items-center gap-2">
                    <button onClick={handleClearProfile} className="text-red-400/50 hover:text-red-400 text-xs">清档</button>
                    <button onClick={() => { setShowProfileForm(true); setShowProfilePanel(false); }} className="text-paper/30 hover:text-gold text-xs">编辑</button>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  {userProfile.name && <Row label="称谓" value={userProfile.name} />}
                  {userProfile.birth && <Row label="出生" value={`${userProfile.birth.year}/${userProfile.birth.month}/${userProfile.birth.day} ${userProfile.birth.hour}:${String(userProfile.birth.minute || 0).padStart(2,'0')} · ${userProfile.birth.locationName || '未知'}`} />}
                  {userProfile.occupation && <Row label="职业" value={userProfile.occupation} />}
                  {userProfile.hobbies && <Row label="兴趣" value={userProfile.hobbies} />}
                  {userProfile.goals && <Row label="目标" value={userProfile.goals} />}
                  {userProfile.relationship && <Row label="感情" value={userProfile.relationship} />}
                </div>
                <div className="mt-3 pt-3 border-t border-ink-border text-paper/15 text-xs text-center">爻光通过穷观阵感知此档案</div>
                <button onClick={() => setShowRelatedPanel(!showRelatedPanel)} className="mt-2 w-full text-left text-xs text-gold/60 hover:text-gold transition-colors">👥 {showRelatedPanel ? '收起关联人员' : '查看关联人员'}</button>
                {showRelatedPanel && <RelatedPersonsCard onClose={() => setShowRelatedPanel(false)} onSaved={loadProfile} />}
              </div>
            )}
          </div>
          <button onClick={handleNewConversation} className="text-paper/20 hover:text-paper/50 text-xs transition-colors">新对话</button>
        </div>
      </div>

      <MessageList messages={messages} isLoading={false} onCastTrigger={(method) => openCastModal(method)} onOpenProfile={() => setShowProfileForm(true)} messagesEndRef={messagesEndRef} />

      {pendingCastMethod && (
        <div className="inline-cast-dock px-4">
          <div className="inline-cast-scroll">
            <InlineCastModal
              method={pendingCastMethod}
              birthData={userProfile?.birth || userStats?.birth}
              prefill={pendingCastPrefill}
              onCast={handleCastResult}
              onCancel={() => { setPendingCastMethod(null); setPendingCastPrefill(null); setStageMethod(null); showStageBubble(undefined); }}
            />
          </div>
        </div>
      )}

      {showProfileForm && <ProfileFormModal onComplete={handleProfileComplete} onClose={() => setShowProfileForm(false)} initialData={userProfile} />}

      <ChatInput onSend={handleSend} onQuickCast={(method) => openCastModal(method)} isLoading={isLoading} />
    </div>
    <CastSidebar />
  </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-paper/40">{label}</span>
      <span className="text-paper text-xs">{value}</span>
    </div>
  );
}
