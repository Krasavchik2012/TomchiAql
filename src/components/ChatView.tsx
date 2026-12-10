import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DirectChatPeer, DirectMessage } from '../types';
import { getClientId, getClientSecret } from '../lib/telemetry';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';

interface ChatViewProps {
  authMode: 'demo' | 'local' | 'supabase';
  displayName: string;
  supabaseAccessToken: string | null;
  onNotify: (msg: string) => void;
}

interface ChatSessionState {
  token: string;
  peerId: string;
  shortCode: string;
  displayName: string;
}

type PeerFilter = 'all' | 'chats' | 'online';

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatRelativeSeen(iso: string | null): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Hozirgina';
  if (diffMin < 60) return `${diffMin} daqiqa oldin`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} soat oldin`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays} kun oldin`;
  return new Date(ts).toLocaleDateString('uz-UZ');
}

function authModeLabel(mode: 'demo' | 'local' | 'supabase'): string {
  if (mode === 'supabase') return 'Bulut hisobi';
  if (mode === 'demo') return 'Namoyish';
  return 'Lokal hisob';
}

export const ChatView: React.FC<ChatViewProps> = ({
  authMode,
  displayName,
  supabaseAccessToken,
  onNotify,
}) => {
  const [session, setSession] = useState<ChatSessionState | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [peers, setPeers] = useState<DirectChatPeer[]>([]);
  const [peersLoading, setPeersLoading] = useState(false);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);

  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<PeerFilter>('all');
  const [wsConnected, setWsConnected] = useState(false);
  const [typingPeers, setTypingPeers] = useState<Record<string, boolean>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const selectedPeerRef = useRef<string | null>(null);
  const sessionRef = useRef<ChatSessionState | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<Record<string, number>>({});
  const lastTypingSentRef = useRef<{ peerId: string; ts: number } | null>(null);
  const idleTypingTimerRef = useRef<number | null>(null);

  selectedPeerRef.current = selectedPeerId;
  sessionRef.current = session;

  const fetchPeers = useCallback(async (token: string, silent = false) => {
    if (!silent) setPeersLoading(true);
    try {
      const res = await fetch('/api/chat/peers', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Suhbatdoshlar ro‘yxatini yuklab bo‘lmadi.');
      }
      const json = (await res.json()) as { peers?: DirectChatPeer[] };
      setPeers(Array.isArray(json.peers) ? json.peers : []);
    } catch (err) {
      if (!silent) {
        onNotify(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
      }
    } finally {
      if (!silent) setPeersLoading(false);
    }
  }, [onNotify]);

  // Establish verified chat session (token held strictly in React memory)
  useEffect(() => {
    let cancelled = false;

    const initSession = async () => {
      setSessionLoading(true);
      setSessionError(null);
      try {
        const res = await fetch('/api/chat/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            supabaseAccessToken: authMode === 'supabase' ? supabaseAccessToken || '' : '',
            clientId: getClientId(),
            clientSecret: getClientSecret(),
            displayName: displayName || 'Fermer',
            authMode,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.token) {
          throw new Error(json.error || 'Shaxsiy chat sessiyasini ochib bo‘lmadi.');
        }
        if (cancelled) return;
        const nextSession: ChatSessionState = {
          token: json.token,
          peerId: json.peerId,
          shortCode: json.shortCode,
          displayName: json.displayName,
        };
        setSession(nextSession);
        await fetchPeers(nextSession.token);
      } catch (err) {
        if (!cancelled) {
          setSessionError(
            err instanceof Error ? err.message : 'Chat tizimiga ulanishda xatolik.'
          );
        }
      } finally {
        if (!cancelled) setSessionLoading(false);
      }
    };

    initSession();
    return () => {
      cancelled = true;
    };
  }, [authMode, displayName, supabaseAccessToken, fetchPeers]);

  // Mark messages from target peer as read
  const markConversationRead = useCallback(async (token: string, peerId: string) => {
    try {
      await fetch(`/api/chat/read/${encodeURIComponent(peerId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      setPeers((prev) =>
        prev.map((p) => (p.peerId === peerId ? { ...p, unreadCount: 0 } : p))
      );
    } catch {
      // Non-critical background read sync
    }
  }, []);

  // Load 1-to-1 message history when selected peer changes
  useEffect(() => {
    if (!session?.token || !selectedPeerId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setMessagesLoading(true);

    fetch(`/api/chat/messages/${encodeURIComponent(selectedPeerId)}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Xabarlarni yuklab bo‘lmadi.');
        return json as { messages?: DirectMessage[] };
      })
      .then((json) => {
        if (cancelled) return;
        const list = Array.isArray(json.messages) ? json.messages : [];
        setMessages(list);
        markConversationRead(session.token, selectedPeerId);
      })
      .catch((err) => {
        if (!cancelled) {
          onNotify(err instanceof Error ? err.message : 'Xabarlar yuklanmadi.');
        }
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.token, selectedPeerId, markConversationRead, onNotify]);

  // Real-time WebSocket connection (/ws/chat)
  useEffect(() => {
    if (!session?.token) return;

    let disposed = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let backoffMs = 2000;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/chat`);
      wsRef.current = ws;

      ws.onopen = () => {
        backoffMs = 2000;
        ws.send(JSON.stringify({ type: 'auth', token: session.token }));
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as Record<string, any>;
          const activeSession = sessionRef.current;
          if (!activeSession) return;

          if (payload.type === 'auth:ok') {
            setWsConnected(true);
            fetchPeers(activeSession.token, true);
            return;
          }

          if (payload.type === 'presence:update' && typeof payload.peerId === 'string') {
            const online = Boolean(payload.online);
            setPeers((prev) => {
              const exists = prev.some((p) => p.peerId === payload.peerId);
              if (!exists && online) {
                fetchPeers(activeSession.token, true);
                return prev;
              }
              return prev.map((p) =>
                p.peerId === payload.peerId
                  ? {
                      ...p,
                      online,
                      lastSeenAt: online ? new Date().toISOString() : p.lastSeenAt,
                    }
                  : p
              );
            });
            return;
          }

          if (payload.type === 'typing' && typeof payload.fromPeerId === 'string') {
            const fromPeer = payload.fromPeerId;
            const isTyping = Boolean(payload.isTyping);
            setTypingPeers((prev) => ({ ...prev, [fromPeer]: isTyping }));
            if (typingTimeoutRef.current[fromPeer]) {
              window.clearTimeout(typingTimeoutRef.current[fromPeer]);
            }
            if (isTyping) {
              typingTimeoutRef.current[fromPeer] = window.setTimeout(() => {
                setTypingPeers((prev) => ({ ...prev, [fromPeer]: false }));
              }, 4000);
            }
            return;
          }

          if (payload.type === 'message:new' && payload.message) {
            const msg = payload.message as DirectMessage;
            const myId = activeSession.peerId;
            const activeTarget = selectedPeerRef.current;
            const otherPeerId = msg.senderId === myId ? msg.recipientId : msg.senderId;

            if (activeTarget && otherPeerId === activeTarget) {
              setMessages((prev) => {
                if (prev.some((m) => m.id === msg.id)) return prev;
                return [...prev, msg];
              });
              if (msg.senderId === activeTarget && msg.recipientId === myId) {
                markConversationRead(activeSession.token, activeTarget);
              }
            }

            setPeers((prev) => {
              const found = prev.some((p) => p.peerId === otherPeerId);
              if (!found) {
                fetchPeers(activeSession.token, true);
                return prev;
              }
              const updated = prev.map((p) => {
                if (p.peerId !== otherPeerId) return p;
                const shouldIncrement =
                  msg.recipientId === myId && activeTarget !== otherPeerId;
                return {
                  ...p,
                  lastMessage: msg.text,
                  lastMessageAt: msg.createdAt,
                  unreadCount: shouldIncrement ? p.unreadCount + 1 : p.unreadCount,
                };
              });
              return [...updated].sort((a, b) => {
                if (a.lastMessageAt && b.lastMessageAt) {
                  return (
                    new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
                  );
                }
                if (a.lastMessageAt) return -1;
                if (b.lastMessageAt) return 1;
                return 0;
              });
            });
            return;
          }

          if (payload.type === 'message:read') {
            const byPeerId = String(payload.byPeerId || '');
            const readAt = String(payload.readAt || new Date().toISOString());
            if (byPeerId && byPeerId === selectedPeerRef.current) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.senderId === activeSession.peerId && m.recipientId === byPeerId && !m.readAt
                    ? { ...m, readAt }
                    : m
                )
              );
            }
          }
        } catch {
          // Ignore malformed websocket frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, backoffMs);
          backoffMs = Math.min(backoffMs * 1.5, 10000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      setWsConnected(false);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      Object.values(typingTimeoutRef.current).forEach((t) => window.clearTimeout(t));
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [session?.token, fetchPeers, markConversationRead]);

  // Periodically refresh peer list as a gentle presence fallback
  useEffect(() => {
    if (!session?.token) return;
    const timer = window.setInterval(() => {
      fetchPeers(session.token, true);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [session?.token, fetchPeers]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedPeerId]);

  const sendTypingFrame = useCallback((toPeerId: string, isTyping: boolean) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'typing', toPeerId, isTyping }));
  }, []);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!selectedPeerId) return;
    const now = Date.now();
    if (
      !lastTypingSentRef.current ||
      lastTypingSentRef.current.peerId !== selectedPeerId ||
      now - lastTypingSentRef.current.ts > 1500
    ) {
      sendTypingFrame(selectedPeerId, Boolean(value.trim()));
      lastTypingSentRef.current = { peerId: selectedPeerId, ts: now };
    }
    if (idleTypingTimerRef.current) {
      window.clearTimeout(idleTypingTimerRef.current);
    }
    if (value.trim()) {
      idleTypingTimerRef.current = window.setTimeout(() => {
        if (selectedPeerRef.current) {
          sendTypingFrame(selectedPeerRef.current, false);
        }
      }, 2200);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!session?.token || !selectedPeerId || sending) return;
    const cleanText = draft.trim();
    if (!cleanText) return;

    setSending(true);
    setDraft('');
    sendTypingFrame(selectedPeerId, false);
    if (idleTypingTimerRef.current) {
      window.clearTimeout(idleTypingTimerRef.current);
      idleTypingTimerRef.current = null;
    }

    try {
      const res = await fetch(`/api/chat/messages/${encodeURIComponent(selectedPeerId)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ text: cleanText }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.message) {
        throw new Error(json.error || 'Xabar yuborilmadi.');
      }
      const created = json.message as DirectMessage;
      setMessages((prev) => {
        if (prev.some((m) => m.id === created.id)) return prev;
        return [...prev, created];
      });
      setPeers((prev) =>
        prev.map((p) =>
          p.peerId === selectedPeerId
            ? { ...p, lastMessage: created.text, lastMessageAt: created.createdAt }
            : p
        )
      );
    } catch (err) {
      setDraft(cleanText);
      onNotify(err instanceof Error ? err.message : 'Xabar yuborishda xatolik.');
    } finally {
      setSending(false);
    }
  };

  const handleCopyShortCode = async () => {
    if (!session?.shortCode) return;
    try {
      await navigator.clipboard.writeText(session.shortCode);
      onNotify(`Shaxsiy ID (${session.shortCode}) nusxalandi.`);
    } catch {
      onNotify(`Sizning ID raqamingiz: ${session.shortCode}`);
    }
  };

  const filteredPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return peers.filter((p) => {
      if (filter === 'chats' && !p.lastMessageAt && p.unreadCount === 0) return false;
      if (filter === 'online' && !p.online) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.shortCode.toLowerCase().includes(q) ||
        p.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [peers, searchQuery, filter]);

  const selectedPeer = useMemo(
    () => peers.find((p) => p.peerId === selectedPeerId) || null,
    [peers, selectedPeerId]
  );

  const totalUnread = useMemo(
    () => peers.reduce((sum, p) => sum + (p.unreadCount || 0), 0),
    [peers]
  );

  const onlineCount = useMemo(() => peers.filter((p) => p.online).length, [peers]);

  if (sessionLoading) {
    return (
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-8 text-center">
        <div className="w-10 h-10 rounded-xl bg-[#EBF6F0] text-[#136F4E] flex items-center justify-center mx-auto mb-3">
          <MessageSquare className="w-5 h-5 animate-pulse" />
        </div>
        <h2 className="text-base font-bold text-[#11261E]">Shaxsiy chat yuklanmoqda...</h2>
        <p className="text-xs text-[#5E7268] mt-1">
          Suhbatdoshlar ro‘yxati va jonli aloqa kanali tayyorlanmoqda.
        </p>
      </div>
    );
  }

  if (sessionError || !session) {
    return (
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-8 text-center space-y-3">
        <h2 className="text-base font-bold text-[#11261E]">Chatga ulanib bo‘lmadi</h2>
        <p className="text-sm text-[#5E7268]">
          {sessionError || 'Sessiyani tekshirib qayta urinib ko‘ring.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0F5A3F] text-white text-sm font-semibold whitespace-nowrap shrink-0"
        >
          Qayta urinish
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#11261E]">
            Shaxsiy chat
          </h1>
          <p className="text-xs sm:text-sm text-[#5E7268] mt-0.5">
            Platformadagi har bir fermer va agronom bilan bevosita 1 ga 1 muloqot.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleCopyShortCode}
            title="Shaxsiy chat ID raqamingizni nusxalash"
            className="px-3 py-1.5 rounded-xl bg-white border border-[#DCE5DF] hover:bg-[#F5F9F6] text-xs font-semibold text-[#11261E] flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#136F4E]" />
            <span>Mening ID:</span>
            <span className="font-mono font-bold text-[#136F4E] tabular-nums">
              {session.shortCode}
            </span>
            <Copy className="w-3 h-3 text-[#6B8075]" />
          </button>

          <div className="flex items-center gap-1.5 text-xs text-[#5E7268] px-2.5 py-1.5 rounded-xl bg-white border border-[#DCE5DF] whitespace-nowrap shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span>{wsConnected ? 'Jonli aloqa faol' : 'Ulanmoqda...'}</span>
          </div>
        </div>
      </div>

      {/* Main 2-Pane Chat Surface */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[320px_1fr] lg:grid-cols-[340px_1fr] h-[calc(100vh-12.5rem)] min-h-[520px]">
        {/* Left Pane: Contacts & Threads */}
        <aside
          className={`border-b md:border-b-0 md:border-r border-[#E2EAE5] flex flex-col min-h-0 bg-[#FAFDFB] ${
            selectedPeerId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-[#E2EAE5] space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#11261E]">
                <Users className="w-4 h-4 text-[#136F4E]" />
                <span>Suhbatdoshlar</span>
                <span className="text-[#5E7268] font-normal tabular-nums">
                  · {peers.length} ta ({onlineCount} onlayn)
                </span>
              </div>
              <button
                type="button"
                onClick={() => fetchPeers(session.token)}
                disabled={peersLoading}
                title="Ro‘yxatni yangilash"
                className="p-1.5 rounded-lg text-[#5E7268] hover:text-[#11261E] hover:bg-[#F0F5F2] transition-colors shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${peersLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#70857A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ism yoki ID bo‘yicha qidirish..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] text-xs text-[#11261E] placeholder:text-[#7F9489] focus:outline-none focus:border-[#136F4E]"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F5F2] text-xs">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  {
                    id: 'chats',
                    label: totalUnread > 0 ? `Suhbat (${totalUnread})` : 'Suhbatlar',
                  },
                  { id: 'online', label: `Onlayn (${onlineCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`py-1.5 px-2 rounded-lg font-medium transition-colors whitespace-nowrap truncate ${
                    filter === tab.id
                      ? 'bg-white text-[#11261E] shadow-xs font-semibold'
                      : 'text-[#5E7268] hover:text-[#11261E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#EDF2EF]">
            {filteredPeers.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs font-semibold text-[#31483E]">
                  {peers.length === 0
                    ? 'Hozircha boshqa faol foydalanuvchi ko‘rinmadi'
                    : 'Qidiruv bo‘yicha suhbatdosh topilmadi'}
                </p>
                <p className="text-[11px] text-[#6B8075] leading-relaxed">
                  {peers.length === 0
                    ? 'Ikkinchi foydalanuvchi platformaga kirishi bilan bu ro‘yxatda avtomatik paydo bo‘ladi.'
                    : 'Boshqa ism, ID yoki filtrni tanlab ko‘ring.'}
                </p>
              </div>
            ) : (
              filteredPeers.map((peer) => {
                const isSelected = peer.peerId === selectedPeerId;
                const isTyping = Boolean(typingPeers[peer.peerId]);
                return (
                  <button
                    key={peer.peerId}
                    type="button"
                    onClick={() => setSelectedPeerId(peer.peerId)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[#EBF6F0]'
                        : 'hover:bg-white'
                    }`}
                  >
                    <div className="relative shrink-0 mt-0.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                          isSelected
                            ? 'bg-[#136F4E] text-white'
                            : 'bg-[#E3EFE8] text-[#136F4E]'
                        }`}
                      >
                        {peer.displayName.slice(0, 1).toUpperCase()}
                      </div>
                      <span
                        title={peer.online ? 'Onlayn' : 'Oflayn'}
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                          peer.online ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#11261E] truncate">
                          {peer.displayName}
                        </span>
                        {peer.lastMessageAt && (
                          <span className="text-[11px] text-[#6B8075] tabular-nums shrink-0">
                            {formatMessageTime(peer.lastMessageAt)}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[#6B8075] mt-0.5 truncate">
                        {authModeLabel(peer.authMode)} · ID: {peer.shortCode}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span
                          className={`text-xs truncate ${
                            isTyping
                              ? 'text-[#136F4E] font-medium'
                              : peer.unreadCount > 0
                              ? 'text-[#11261E] font-semibold'
                              : 'text-[#5E7268]'
                          }`}
                        >
                          {isTyping
                            ? 'Yozmoqda...'
                            : peer.lastMessage || 'Yangi shaxsiy suhbat boshlash'}
                        </span>

                        {peer.unreadCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#136F4E] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">
                            {peer.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Active 1-to-1 Conversation */}
        <section
          className={`flex flex-col min-h-0 bg-[#F7FAF8] ${
            selectedPeerId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!selectedPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#EBF6F0] text-[#136F4E] flex items-center justify-center mb-3">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#11261E]">
                Shaxsiy suhbatni tanlang
              </h2>
              <p className="text-xs sm:text-sm text-[#5E7268] max-w-sm mt-1.5 leading-relaxed">
                Chap tarafdagi ro‘yxatdan istalgan fermer yoki mutaxassisni tanlab, yopiq 1 ga 1
                xabar almashishni boshlang.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 bg-white border-b border-[#E2EAE5] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPeerId(null)}
                    className="md:hidden p-1.5 rounded-lg text-[#31483E] hover:bg-[#F0F5F2] shrink-0"
                    aria-label="Ro‘yxatga qaytish"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  <div className="relative shrink-0">
                    <div className="w-9 h-9 rounded-xl bg-[#E3EFE8] text-[#136F4E] font-bold text-sm flex items-center justify-center">
                      {selectedPeer.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                        selectedPeer.online ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#11261E] truncate">
                      {selectedPeer.displayName}
                    </div>
                    <div className="text-[11px] text-[#5E7268] truncate">
                      {typingPeers[selectedPeer.peerId] ? (
                        <span className="text-[#136F4E] font-semibold">Yozmoqda...</span>
                      ) : selectedPeer.online ? (
                        <span className="text-emerald-700 font-medium">
                          Onlayn · ID: {selectedPeer.shortCode}
                        </span>
                      ) : (
                        <span>
                          Oxirgi faollik: {formatRelativeSeen(selectedPeer.lastSeenAt)} · ID:{' '}
                          {selectedPeer.shortCode}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="hidden sm:inline-block text-[11px] text-[#6B8075] whitespace-nowrap shrink-0">
                  Shaxsiy 1:1 kanal
                </span>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
                {messagesLoading ? (
                  <div className="py-12 text-center text-xs text-[#5E7268]">
                    Xabarlar yuklanmoqda...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-[#11261E]">
                      Hali xabarlar yo‘q
                    </p>
                    <p className="text-xs text-[#5E7268]">
                      {selectedPeer.displayName} bilan suhbatni boshlash uchun quyida xabar yozing.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === session.peerId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                            isMine
                              ? 'bg-[#136F4E] text-white rounded-br-md'
                              : 'bg-white border border-[#DCE5DF] text-[#11261E] rounded-bl-md'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                              isMine ? 'text-emerald-100' : 'text-[#6B8075]'
                            }`}
                          >
                            <span>{formatMessageTime(msg.createdAt)}</span>
                            {isMine &&
                              (msg.readAt ? (
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-200" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-emerald-100/80" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 sm:p-4 bg-white border-t border-[#E2EAE5] flex items-end gap-2.5"
              >
                <div className="flex-1 min-w-0">
                  <textarea
                    rows={1}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={`${selectedPeer.displayName} ga xabar yozing...`}
                    className="w-full resize-none px-3.5 py-2.5 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] text-sm text-[#11261E] placeholder:text-[#7F9489] focus:outline-none focus:border-[#136F4E] max-h-32"
                  />
                  {draft.length > 1600 && (
                    <div className="text-[11px] text-[#6B8075] mt-1 text-right tabular-nums">
                      {draft.length}/2000
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0F5A3F] disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Yuborish</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
