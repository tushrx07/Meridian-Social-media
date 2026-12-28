import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API_ORIGIN } from '../api/client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [onlineIds, setOnlineIds] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [openChats, setOpenChats] = useState([]);
  const [messagesByConv, setMessagesByConv] = useState({});
  const [typingByConv, setTypingByConv] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/messages/conversations');
      setConversations(data.conversations || []);
    } catch {
      // ignore
    }
  }, [user]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadNotifCount(data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setOnlineIds([]);
      setConversations([]);
      setOpenChats([]);
      setMessagesByConv({});
      return;
    }

    loadConversations();
    loadNotifications();

    const socket = io(API_ORIGIN || '/', {
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on('presence:update', ({ onlineIds: ids }) => {
      setOnlineIds(ids || []);
    });

    socket.on('message:new', ({ conversationId, message }) => {
      setMessagesByConv((prev) => {
        const list = prev[conversationId] || [];
        if (list.some((m) => m._id === message._id)) return prev;
        // Replace matching optimistic message from current user if present
        const optIdx = list.findIndex(
          (m) =>
            m.optimistic &&
            String(m.sender?._id || m.sender) === String(message.sender?._id || message.sender) &&
            (m.text || '') === (message.text || '')
        );
        if (optIdx !== -1) {
          const next = [...list];
          next[optIdx] = message;
          return { ...prev, [conversationId]: next };
        }
        return { ...prev, [conversationId]: [...list, message] };
      });
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conversationId);
        if (!exists) {
          loadConversations();
          return prev;
        }
        const isMine = String(message.sender?._id || message.sender) === String(user?._id);
        return prev
          .map((c) =>
            c._id === conversationId
              ? {
                  ...c,
                  lastMessage: message,
                  lastMessageAt: message.createdAt || new Date().toISOString(),
                  unreadCount: isMine ? c.unreadCount : (c.unreadCount || 0) + 1,
                }
              : c
          )
          .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));
      });
    });

    socket.on('messages:read', ({ conversationId, readerId }) => {
      setMessagesByConv((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.map((m) =>
            m.readBy?.includes(readerId) ? m : { ...m, readBy: [...(m.readBy || []), readerId] }
          ),
        };
      });
    });

    socket.on('message:reaction', ({ conversationId, messageId, reactions }) => {
      setMessagesByConv((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.map((m) => (m._id === messageId ? { ...m, reactions } : m)),
        };
      });
    });

    socket.on('message:deleted', ({ conversationId, messageId }) => {
      setMessagesByConv((prev) => {
        const list = prev[conversationId];
        if (!list) return prev;
        return {
          ...prev,
          [conversationId]: list.filter((m) => m._id !== messageId),
        };
      });
    });

    socket.on('typing:start', ({ conversationId, userId }) => {
      setTypingByConv((prev) => ({ ...prev, [conversationId]: userId }));
    });

    socket.on('typing:stop', ({ conversationId }) => {
      setTypingByConv((prev) => {
        const next = { ...prev };
        delete next[conversationId];
        return next;
      });
    });

    socket.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadNotifCount((c) => c + 1);
    });

    return () => {
      socket.disconnect();
    };
  }, [user, loadConversations, loadNotifications]);

  const fetchMessages = useCallback(async (conversationId) => {
    const { data } = await api.get(`/messages/conversations/${conversationId}/messages`);
    setMessagesByConv((prev) => ({ ...prev, [conversationId]: data.messages || [] }));
    await api.post(`/messages/conversations/${conversationId}/read`).catch(() => {});
    setConversations((prev) =>
      prev.map((c) => (c._id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const openChatWithUser = useCallback(
    async (recipientId) => {
      const { data } = await api.post('/messages/conversations', { recipientId });
      const conv = data.conversation;
      await fetchMessages(conv._id);
      setConversations((prev) =>
        prev.some((c) => c._id === conv._id) ? prev : [conv, ...prev]
      );
      setOpenChats((prev) => {
        if (prev.some((c) => c._id === conv._id)) return prev;
        return [...prev.slice(-1), conv];
      });
      return conv;
    },
    [fetchMessages]
  );

  const closeFloatingChat = useCallback((conversationId) => {
    setOpenChats((prev) => prev.filter((c) => c._id !== conversationId));
  }, []);

  const sendMessage = useCallback(
    async (conversationId, text, mediaFile = null) => {
      const tempId = `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const localPreview = mediaFile ? URL.createObjectURL(mediaFile) : null;
      const inferredType = mediaFile
        ? mediaFile.type?.startsWith('video/')
          ? 'video'
          : mediaFile.type?.startsWith('audio/')
            ? 'audio'
            : 'image'
        : '';
      const optimisticMsg = {
        _id: tempId,
        optimistic: true,
        sender: user,
        text: text || '',
        image: inferredType === 'image' ? localPreview : '',
        mediaUrl: localPreview || '',
        mediaType: inferredType,
        reactions: [],
        readBy: [],
        createdAt: new Date().toISOString(),
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: [...(prev[conversationId] || []), optimisticMsg],
      }));

      setConversations((prev) =>
        prev
          .map((c) =>
            c._id === conversationId
              ? { ...c, lastMessage: optimisticMsg, lastMessageAt: optimisticMsg.createdAt }
              : c
          )
          .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
      );

      try {
        const form = new FormData();
        if (text) form.append('text', text);
        if (mediaFile) form.append('media', mediaFile);
        const { data } = await api.post(`/messages/conversations/${conversationId}/messages`, form);
        const realMsg = data.message;

        setMessagesByConv((prev) => {
          const list = prev[conversationId] || [];
          const hasReal = list.some((m) => m._id === realMsg._id);
          if (hasReal) {
            return { ...prev, [conversationId]: list.filter((m) => m._id !== tempId) };
          }
          return {
            ...prev,
            [conversationId]: list.map((m) => (m._id === tempId ? realMsg : m)),
          };
        });
        if (localPreview) URL.revokeObjectURL(localPreview);
        return realMsg;
      } catch (err) {
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).filter((m) => m._id !== tempId),
        }));
        if (localPreview) URL.revokeObjectURL(localPreview);
        throw err;
      }
    },
    [user]
  );

  const emitTyping = useCallback((conversationId, recipientId, isTyping) => {
    socketRef.current?.emit(isTyping ? 'typing:start' : 'typing:stop', {
      conversationId,
      recipientId,
    });
  }, []);

  const markConversationRead = useCallback(async (conversationId) => {
    await api.post(`/messages/conversations/${conversationId}/read`).catch(() => {});
    setConversations((prev) =>
      prev.map((c) => (c._id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const reactToMessage = useCallback(
    async (messageId, symbol, conversationId = null) => {
      if (conversationId && user?._id) {
        setMessagesByConv((prev) => {
          const list = prev[conversationId];
          if (!list) return prev;
          return {
            ...prev,
            [conversationId]: list.map((m) => {
              if (m._id !== messageId) return m;
              const existing = (m.reactions || []).filter(
                (r) => String(r.user?._id || r.user) !== String(user._id)
              );
              const hadSame = (m.reactions || []).some(
                (r) => String(r.user?._id || r.user) === String(user._id) && r.symbol === symbol
              );
              return {
                ...m,
                reactions: hadSame ? existing : [...existing, { user: user._id, symbol }],
              };
            }),
          };
        });
      }
      await api.post(`/messages/messages/${messageId}/react`, { symbol }).catch(() => {});
    },
    [user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    await api.post('/notifications/read-all').catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadNotifCount(0);
  }, []);

  const totalUnreadMessages = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <SocketContext.Provider
      value={{
        onlineIds,
        conversations,
        openChats,
        messagesByConv,
        typingByConv,
        notifications,
        unreadNotifCount,
        totalUnreadMessages,
        loadConversations,
        fetchMessages,
        openChatWithUser,
        closeFloatingChat,
        sendMessage,
        emitTyping,
        markConversationRead,
        reactToMessage,
        markAllNotificationsRead,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
