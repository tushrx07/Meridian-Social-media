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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { formatRelativeTime } from '../api/client';
import Avatar from '../components/Avatar';

const DM_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍'];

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
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [reactingMsgId, setReactingMsgId] = useState(null);
  const scrollRef = useRef(null);
  const prevConvRef = useRef(null);
  const typingTimer = useRef(null);

  useEffect(() => {
    if (!selectedId && conversations.length > 0) {
      setSelectedId(conversations[0]._id);
    }
  }, [conversations, selectedId]);

  useEffect(() => {
    if (selectedId) fetchMessages(selectedId);
  }, [selectedId, fetchMessages]);

  // Close reaction popover on Escape
  useEffect(() => {
    if (!reactingMsgId) return;
    function onKey(e) {
      if (e.key === 'Escape') setReactingMsgId(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reactingMsgId]);

  const activeConv = conversations.find((c) => c._id === selectedId);
  const other = activeConv?.participants?.find((p) => String(p._id) !== String(user?._id));
  const messages = selectedId ? messagesByConv[selectedId] || [] : [];
  const isTyping = selectedId ? Boolean(typingByConv[selectedId]) : false;
  const isOnline = other ? onlineIds.includes(other._id) : false;

  // Smart scroll: instant when switching conversations, smooth when new messages arrive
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

  function handleSelectImage(file) {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    if (!file) {
      setImageFile(null);
      setImagePreview('');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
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

  async function handleSend(e) {
    e.preventDefault();
    if (!selectedId) return;
    const trimmed = text.trim();
    const fileToSend = imageFile;

    if (!trimmed && !fileToSend) {
      sendMessage(selectedId, '❤️', null).catch(() => showToast('Failed to send', 'error'));
      return;
    }

    // Clear input immediately for zero-lag feel
    setText('');
    handleSelectImage(null);
    emitTyping(selectedId, other?._id, false);

    try {
      await sendMessage(selectedId, trimmed, fileToSend);
    } catch {
      showToast('Message failed to send', 'error');
    }
  }

  return (
    <div
      data-lenis-prevent
      className="h-[calc(100vh-3.5rem)] md:h-screen bg-white dark:bg-black grid md:grid-cols-12 overflow-hidden"
    >
      {/* Left Instagram DM Inbox */}
      <aside
        className={`md:col-span-4 lg:col-span-4 border-r border-ig-border dark:border-ig-darkBorder flex-col min-h-0 ${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-6 pt-7 pb-4 flex items-center justify-between shrink-0">
          <h1 className="text-xl font-bold">{user?.username}</h1>
          <span className="text-xs text-ig-muted dark:text-ig-darkMuted">
            {onlineIds.length} active
          </span>
        </div>

        {/* Active Notes / Online Strip */}
        {(user?.connections || []).length > 0 && (
          <div className="px-5 pb-4 flex gap-4 overflow-x-auto no-scrollbar shrink-0">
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
                <span className="text-xs text-ig-muted dark:text-ig-darkMuted truncate w-full text-center">
                  {conn.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="px-6 py-2 text-sm font-bold shrink-0">Messages</div>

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
                className={`w-full px-6 py-3 flex items-center gap-3 text-left transition-colors ${
                  active
                    ? 'bg-[#EFEFEF] dark:bg-[#262626]'
                    : 'hover:bg-[#FAFAFA] dark:hover:bg-[#121212]'
                }`}
              >
                <Avatar user={peer} size="lg" online={onlineIds.includes(peer?._id)} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{peer?.name}</div>
                  <div className="flex items-center gap-1 text-xs text-ig-muted dark:text-ig-darkMuted mt-0.5">
                    <span
                      className={`truncate ${
                        conv.unreadCount > 0 ? 'font-bold text-[#262626] dark:text-white' : ''
                      }`}
                    >
                      {typingByConv[conv._id]
                        ? 'Typing...'
                        : conv.lastMessage?.text || (conv.lastMessage?.image ? 'Sent a photo' : 'Active')}
                    </span>
                    <span>·</span>
                    <span className="shrink-0">{formatRelativeTime(conv.lastMessageAt)}</span>
                  </div>
                </div>
                {conv.unreadCount > 0 && !active && (
                  <span className="w-2.5 h-2.5 rounded-full bg-ig-blue shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Instagram DM Thread */}
      <section
        className={`md:col-span-8 lg:col-span-8 flex-col min-h-0 ${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-24 h-24 rounded-full border-2 border-[#262626] dark:border-white flex items-center justify-center mb-4">
              <MessageCircle className="w-11 h-11 stroke-[1.4]" />
            </div>
            <h2 className="text-xl font-normal">Your messages</h2>
            <p className="text-sm text-ig-muted dark:text-ig-darkMuted mt-1">
              Send private photos and live messages to a friend.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-4 md:px-6 py-3.5 border-b border-ig-border dark:border-ig-darkBorder flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setMobileShowThread(false)}
                  className="md:hidden p-1.5 -ml-1 hover:opacity-70"
                  aria-label="Back to inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Link to={`/profile/${other?.username}`} className="flex items-center gap-3">
                  <Avatar user={other} size="md" online={isOnline} />
                  <div>
                    <div className="text-base font-semibold leading-tight">{other?.name}</div>
                    <div className="text-xs text-ig-muted dark:text-ig-darkMuted">
                      {isTyping
                        ? 'Typing...'
                        : isOnline
                        ? 'Active now'
                        : `Active ${formatRelativeTime(other?.lastSeen)}`}
                    </div>
                  </div>
                </Link>
              </div>
              <Link to={`/profile/${other?.username}`} className="ig-btn-gray text-xs">
                View profile
              </Link>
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
                return (
                  <motion.div
                    key={m._id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: m.optimistic ? 0.72 : 1, y: 0 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className={`flex flex-col group ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-end gap-2 max-w-[78%] md:max-w-[72%]">
                      {!mine && <Avatar user={other} size="xs" />}
                      <div className="relative">
                        <div
                          onDoubleClick={() => {
                            if (!m.optimistic) reactToMessage(m._id, '❤️', selectedId);
                          }}
                          className={`rounded-[16px] px-4 py-2 text-[14px] leading-snug cursor-pointer select-text ${
                            mine
                              ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)]'
                              : 'bg-[var(--color-bg-hover)] text-[var(--color-text)]'
                          }`}
                        >
                          {m.image && (
                            <img
                              src={m.image}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="rounded-2xl mb-1.5 max-h-64 object-cover"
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
                                className="px-1.5 py-0.5 rounded-full bg-white dark:bg-[#262626] border border-ig-border dark:border-ig-darkBorder text-xs shadow-sm"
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
                            } opacity-0 group-hover:opacity-100 p-1 text-ig-muted transition-opacity`}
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
                            } flex items-center gap-1 bg-white dark:bg-[#262626] rounded-full px-2.5 py-1 shadow-xl border border-ig-border dark:border-ig-darkBorder z-20`}
                          >
                            {DM_REACTIONS.map((sym) => (
                              <button
                                key={sym}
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
                      <span className="mt-1 text-[11px] text-ig-muted flex items-center gap-1 px-1">
                        <CheckCheck className="w-3 h-3 text-ig-blue" /> Seen
                      </span>
                    )}
                  </motion.div>
                );
              })}

              {isTyping && (
                <div className="flex items-center gap-2">
                  <Avatar user={other} size="xs" />
                  <div className="inline-flex items-center gap-1 px-4 py-3 rounded-full bg-[#EFEFEF] dark:bg-[#262626]">
                    <span className="w-1.5 h-1.5 rounded-full bg-ig-muted typing-dot" />
                    <span className="w-1.5 h-1.5 rounded-full bg-ig-muted typing-dot" />
                    <span className="w-1.5 h-1.5 rounded-full bg-ig-muted typing-dot" />
                  </div>
                </div>
              )}
            </div>

            {/* Rounded Pill DM Input with Photo Preview */}
            <form onSubmit={handleSend} className="p-4 shrink-0 space-y-2">
              {imagePreview && (
                <div className="relative inline-block ml-2">
                  <img
                    src={imagePreview}
                    alt="Attachment preview"
                    className="h-20 w-20 object-cover rounded-xl border border-ig-border dark:border-ig-darkBorder"
                  />
                  <button
                    type="button"
                    onClick={() => handleSelectImage(null)}
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2.5 px-4 py-2 rounded-full border border-ig-border dark:border-ig-darkBorder focus-within:border-ig-blue/60 transition-colors">
                <label className="cursor-pointer hover:opacity-70 transition-opacity">
                  <ImageIcon className="w-5 h-5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSelectImage(e.target.files?.[0] || null)}
                  />
                </label>

                <input
                  value={text}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />

                {text.trim() || imageFile ? (
                  <button
                    type="submit"
                    className="text-sm font-semibold text-ig-blue hover:opacity-80 active:scale-95 transition-all"
                  >
                    Send
                  </button>
                ) : (
                  <button
                    type="submit"
                    title="Send heart"
                    className="hover:scale-110 active:scale-90 transition-transform"
                  >
                    <Heart className="w-5 h-5 text-ig-red" fill="#FF3040" />
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
