import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Image as ImageIcon,
  Heart,
  Smile,
  MessageCircle,
  CheckCheck,
  X,
  ArrowLeft,
  Mic,
  Square,
  Trash2,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { formatRelativeTime } from '../api/client';
import Avatar from '../components/Avatar';

const DM_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍'];

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MessagesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    onlineIds,
    conversations,
    messagesByConv,
    typingByConv,
    fetchMessages,
    openChatWithUser,
    sendMessage,
    emitTyping,
    markConversationRead,
    reactToMessage,
  } = useSocket();

  const [selectedId, setSelectedId] = useState(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [mediaPreviewType, setMediaPreviewType] = useState('');
  const [reactingMsgId, setReactingMsgId] = useState(null);

  // Voice recorder state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef(null);
  const recordStreamRef = useRef(null);
  const recordChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const discardRecordRef = useRef(false);

  const scrollRef = useRef(null);
  const prevConvRef = useRef(null);
  const typingTimer = useRef(null);

  useEffect(() => {
    if (!selectedId && conversations.length > 0 && window.innerWidth >= 768) {
      setSelectedId(conversations[0]._id);
    }
  }, [conversations, selectedId]);

  useEffect(() => {
    if (selectedId) fetchMessages(selectedId);
  }, [selectedId, fetchMessages]);

  useEffect(() => {
    if (!reactingMsgId) return;
    function onKey(e) {
      if (e.key === 'Escape') setReactingMsgId(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reactingMsgId]);

  useEffect(() => {
    return () => {
      clearInterval(recordTimerRef.current);
      recordStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const activeConv = conversations.find((c) => c._id === selectedId);
  const other = activeConv?.participants?.find((p) => String(p._id) !== String(user?._id));
  const messages = selectedId ? messagesByConv[selectedId] || [] : [];
  const isTyping = selectedId ? Boolean(typingByConv[selectedId]) : false;
  const isOnline = other ? onlineIds.includes(other._id) : false;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const switched = prevConvRef.current !== selectedId;
    prevConvRef.current = selectedId;

    el.scrollTo({
      top: el.scrollHeight,
      behavior: switched ? 'auto' : 'smooth',
    });

    if (selectedId && messages.length > 0) {
      markConversationRead(selectedId);
    }
  }, [messages.length, isTyping, selectedId, markConversationRead]);

  function handleSelectMedia(file) {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    if (!file) {
      setMediaFile(null);
      setMediaPreview('');
      setMediaPreviewType('');
      return;
    }
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setMediaPreviewType(
      file.type?.startsWith('video/')
        ? 'video'
        : file.type?.startsWith('audio/')
          ? 'audio'
          : 'image'
    );
  }

  function handleInputChange(val) {
    setText(val);
    if (!selectedId || !other?._id) return;
    emitTyping(selectedId, other._id, true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      emitTyping(selectedId, other._id, false);
    }, 1200);
  }

  async function startVoiceRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Voice recording is not supported in this browser.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      recordChunksRef.current = [];
      discardRecordRef.current = false;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        clearInterval(recordTimerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        recordStreamRef.current = null;
        setRecording(false);
        setRecordSeconds(0);

        if (discardRecordRef.current || recordChunksRef.current.length === 0) {
          recordChunksRef.current = [];
          return;
        }

        const actualMime = recorder.mimeType || 'audio/webm';
        const ext = actualMime.includes('mp4') ? 'm4a' : actualMime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(recordChunksRef.current, { type: actualMime });
        recordChunksRef.current = [];
        const voiceFile = new File([blob], `voice-${Date.now()}.${ext}`, { type: actualMime });

        if (!selectedId) return;
        try {
          await sendMessage(selectedId, '', voiceFile);
        } catch (err) {
          showToast(
            err.response?.data?.error?.message || err.response?.data?.message || 'Voice note failed to send',
            'error'
          );
        }
      };

      recorder.start(250);
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      showToast('Microphone permission is required for voice messages.', 'error');
    }
  }

  function stopVoiceRecording(discard = false) {
    discardRecordRef.current = discard;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      clearInterval(recordTimerRef.current);
      recordStreamRef.current?.getTracks().forEach((t) => t.stop());
      setRecording(false);
      setRecordSeconds(0);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!selectedId) return;
    const trimmed = text.trim();
    const fileToSend = mediaFile;

    if (!trimmed && !fileToSend) {
      sendMessage(selectedId, '❤️', null).catch(() => showToast('Failed to send', 'error'));
      return;
    }

    setText('');
    handleSelectMedia(null);
    emitTyping(selectedId, other?._id, false);

    try {
      await sendMessage(selectedId, trimmed, fileToSend);
    } catch (err) {
      showToast(
        err.response?.data?.error?.message || err.response?.data?.message || 'Message failed to send',
        'error'
      );
    }
  }

  function getLastMessageLabel(conv) {
    if (typingByConv[conv._id]) return 'Typing...';
    const last = conv.lastMessage;
    if (!last) return 'Active';
    if (last.text) return last.text;
    if (last.mediaType === 'video') return 'Sent a video';
    if (last.mediaType === 'audio') return 'Sent a voice message';
    if (last.image || last.mediaUrl) return 'Sent a photo';
    return 'Active';
  }

  return (
    <div
      data-lenis-prevent
      className="h-[calc(100dvh-3.5rem-3.25rem)] md:h-[100dvh] bg-[var(--color-bg)] text-[var(--color-text)] grid md:grid-cols-12 overflow-hidden"
    >
      {/* Left Inbox */}
      <aside
        className={`md:col-span-4 lg:col-span-4 border-r border-[var(--color-border)] flex-col min-h-0 ${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-5 md:px-6 pt-5 md:pt-7 pb-3 flex items-center justify-between shrink-0">
          <h1 className="text-xl font-bold">{user?.username}</h1>
          <span className="text-xs text-[var(--color-text-secondary)]">
            {onlineIds.filter((id) => String(id) !== String(user?._id)).length} active
          </span>
        </div>

        {(user?.connections || []).length > 0 && (
          <div className="px-5 pb-3 flex gap-4 overflow-x-auto no-scrollbar shrink-0">
            {(user.connections || []).map((conn) => (
              <button
                key={conn._id}
                onClick={async () => {
                  const conv = await openChatWithUser(conn._id);
                  setSelectedId(conv._id);
                  setMobileShowThread(true);
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 w-16 active:scale-95 transition-transform"
              >
                <Avatar user={conn} size="lg" online={onlineIds.includes(conn._id)} />
                <span className="text-xs text-[var(--color-text-secondary)] truncate w-full text-center">
                  {conn.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="px-5 md:px-6 py-2 text-sm font-bold shrink-0">Messages</div>

        <div className="flex-1 overflow-y-auto scroll-contain">
          {conversations.map((conv) => {
            const peer = conv.participants?.find((p) => String(p._id) !== String(user?._id));
            const active = conv._id === selectedId;
            return (
              <button
                key={conv._id}
                onClick={() => {
                  setSelectedId(conv._id);
                  setMobileShowThread(true);
                }}
                className={`w-full px-5 md:px-6 py-3 flex items-center gap-3 text-left transition-colors ${
                  active ? 'bg-[var(--color-bg-hover)]' : 'hover:bg-[var(--color-bg-subtle)]'
                }`}
              >
                <Avatar user={peer} size="lg" online={onlineIds.includes(peer?._id)} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{peer?.name}</div>
                  <div className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)] mt-0.5">
                    <span
                      className={`truncate ${
                        conv.unreadCount > 0 ? 'font-bold text-[var(--color-text)]' : ''
                      }`}
                    >
                      {getLastMessageLabel(conv)}
                    </span>
                    <span>·</span>
                    <span className="shrink-0">{formatRelativeTime(conv.lastMessageAt)}</span>
                  </div>
                </div>
                {conv.unreadCount > 0 && !active && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-accent)] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right DM Thread */}
      <section
        className={`md:col-span-8 lg:col-span-8 flex-col min-h-0 ${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-20 h-20 rounded-full border-2 border-[var(--color-text)] flex items-center justify-center mb-4">
              <MessageCircle className="w-10 h-10 stroke-[1.4]" />
            </div>
            <h2 className="text-xl font-normal">Your messages</h2>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              Send private photos, videos, voice notes, and live messages.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-4 md:px-6 py-3 border-b border-[var(--color-border)] flex items-center justify-between shrink-0 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setMobileShowThread(false);
                    setSelectedId(null);
                  }}
                  className="md:hidden p-1.5 -ml-1 hover:opacity-70"
                  aria-label="Back to inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Link to={`/profile/${other?.username}`} className="flex items-center gap-3 min-w-0">
                  <Avatar user={other} size="md" online={isOnline} />
                  <div className="min-w-0">
                    <div className="text-base font-semibold leading-tight truncate">{other?.name}</div>
                    <div className="text-xs text-[var(--color-text-secondary)] truncate">
                      {isTyping
                        ? 'Typing...'
                        : isOnline
                          ? 'Active now'
                          : `Active ${formatRelativeTime(other?.lastSeen)}`}
                    </div>
                  </div>
                </Link>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link to={`/profile/${other?.username}`} className="ig-btn-gray text-xs">
                  View profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileShowThread(false);
                    setSelectedId(null);
                  }}
                  className="hidden md:inline-flex p-1.5 rounded-lg hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]"
                  aria-label="Close conversation"
                  title="Close conversation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Message Stream */}
            <div
              ref={scrollRef}
              onClick={() => reactingMsgId && setReactingMsgId(null)}
              className="flex-1 overflow-y-auto scroll-contain px-4 md:px-6 py-4 space-y-2.5"
            >
              {messages.map((m) => {
                const mine = String(m.sender?._id || m.sender) === String(user?._id);
                const read = m.readBy?.some((id) => String(id) === String(other?._id));
                const mUrl = m.mediaUrl || m.image || '';
                const mType = m.mediaType || (mUrl ? 'image' : '');

                return (
                  <motion.div
                    key={m._id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: m.optimistic ? 0.72 : 1, y: 0 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className={`flex flex-col group ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-end gap-2 max-w-[84%] md:max-w-[72%]">
                      {!mine && <Avatar user={other} size="xs" />}
                      <div className="relative">
                        <div
                          onDoubleClick={() => {
                            if (!m.optimistic) reactToMessage(m._id, '❤️', selectedId);
                          }}
                          className={`rounded-[16px] px-3.5 py-2 text-[14px] leading-snug cursor-pointer select-text ${
                            mine
                              ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)]'
                              : 'bg-[var(--color-bg-hover)] text-[var(--color-text)]'
                          }`}
                        >
                          {mUrl && mType === 'video' && (
                            <video
                              src={mUrl}
                              controls
                              playsInline
                              className="rounded-xl mb-1.5 max-h-64 max-w-full bg-black"
                            />
                          )}
                          {mUrl && mType === 'audio' && (
                            <audio
                              src={mUrl}
                              controls
                              className="max-w-[230px] sm:max-w-[270px] h-9 my-0.5"
                            />
                          )}
                          {mUrl && mType === 'image' && (
                            <img
                              src={mUrl}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="rounded-xl mb-1.5 max-h-64 object-cover"
                            />
                          )}
                          {m.text}
                        </div>

                        {m.reactions?.length > 0 && (
                          <div
                            className={`flex gap-0.5 -mt-2 ${
                              mine ? 'justify-end pr-2' : 'justify-start pl-2'
                            }`}
                          >
                            {m.reactions.map((r, i) => (
                              <span
                                key={i}
                                className="px-1.5 py-0.5 rounded-full bg-[var(--color-bg)] border border-[var(--color-border)] text-xs shadow-sm"
                              >
                                {r.symbol}
                              </span>
                            ))}
                          </div>
                        )}

                        {!m.optimistic && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReactingMsgId((cur) => (cur === m._id ? null : m._id));
                            }}
                            className={`absolute top-1/2 -translate-y-1/2 ${
                              mine ? '-left-8' : '-right-8'
                            } opacity-0 group-hover:opacity-100 p-1 text-[var(--color-text-secondary)] transition-opacity`}
                          >
                            <Smile className="w-4 h-4" />
                          </button>
                        )}

                        {reactingMsgId === m._id && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{ duration: 0.12 }}
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute -top-10 ${
                              mine ? 'right-0' : 'left-0'
                            } flex items-center gap-1 bg-[var(--color-bg)] rounded-full px-2.5 py-1 shadow-xl border border-[var(--color-border)] z-20`}
                          >
                            {DM_REACTIONS.map((sym) => (
                              <button
                                key={sym}
                                type="button"
                                onClick={() => {
                                  reactToMessage(m._id, sym, selectedId);
                                  setReactingMsgId(null);
                                }}
                                className="hover:scale-125 active:scale-95 transition-transform px-0.5 text-lg"
                              >
                                {sym}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </div>
                    </div>

                    {mine && read && !m.optimistic && (
                      <span className="mt-1 text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1 px-1">
                        <CheckCheck className="w-3 h-3 text-[var(--color-accent)]" /> Seen
                      </span>
                    )}
                  </motion.div>
                );
              })}

              {isTyping && (
                <div className="flex items-center gap-2">
                  <Avatar user={other} size="xs" />
                  <div className="inline-flex items-center gap-1 px-4 py-3 rounded-full bg-[var(--color-bg-hover)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-secondary)] typing-dot" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-secondary)] typing-dot" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-secondary)] typing-dot" />
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <form onSubmit={handleSend} className="p-3 md:p-4 shrink-0 space-y-2 border-t border-[var(--color-border)] md:border-t-0">
              {mediaPreview && (
                <div className="relative inline-block ml-2">
                  {mediaPreviewType === 'video' ? (
                    <video
                      src={mediaPreview}
                      muted
                      playsInline
                      className="h-20 w-28 object-cover rounded-xl border border-[var(--color-border)] bg-black"
                    />
                  ) : (
                    <img
                      src={mediaPreview}
                      alt="Attachment preview"
                      className="h-20 w-20 object-cover rounded-xl border border-[var(--color-border)]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => handleSelectMedia(null)}
                    aria-label="Remove attachment"
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {recording ? (
                <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-full border border-[var(--color-danger)] bg-[var(--color-bg-subtle)]">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-danger)] animate-pulse" />
                    <span className="font-medium">Recording</span>
                    <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                      {formatDuration(recordSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stopVoiceRecording(true)}
                      aria-label="Cancel voice recording"
                      className="p-1.5 rounded-full text-[var(--color-text-secondary)] hover:text-[var(--color-danger)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stopVoiceRecording(false)}
                      aria-label="Send voice message"
                      className="px-3 py-1 rounded-full bg-[var(--color-accent)] text-[var(--color-text-inverse)] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Square className="w-3 h-3 fill-current" /> Send
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-full border border-[var(--color-border)] focus-within:border-[var(--color-accent)] transition-colors">
                  <label className="cursor-pointer hover:opacity-70 transition-opacity" title="Attach photo or video">
                    <ImageIcon className="w-5 h-5" />
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => handleSelectMedia(e.target.files?.[0] || null)}
                    />
                  </label>

                  <input
                    value={text}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder="Message..."
                    className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none"
                  />

                  {text.trim() || mediaFile ? (
                    <button
                      type="submit"
                      className="text-sm font-semibold text-[var(--color-accent)] hover:opacity-80 active:scale-95 transition-all inline-flex items-center gap-1"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={startVoiceRecording}
                        aria-label="Record voice message"
                        title="Record voice message"
                        className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-accent)] transition-colors"
                      >
                        <Mic className="w-5 h-5" />
                      </button>
                      <button
                        type="submit"
                        title="Send heart"
                        className="hover:scale-110 active:scale-90 transition-transform"
                      >
                        <Heart className="w-5 h-5 text-[var(--color-like)]" fill="currentColor" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </form>
          </>
        )}
      </section>
    </div>
  );
}
