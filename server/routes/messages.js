import express from 'express';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { upload, verifyUploadedMedia, getUploadedUrl } from '../middleware/upload.js';

const router = express.Router();
const USER_FIELDS = 'name username avatar headline isOnline lastSeen verified';

router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: req.user._id })
      .sort({ lastMessageAt: -1 })
      .populate('participants', USER_FIELDS)
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      });

    const enriched = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await Message.countDocuments({
          conversation: conv._id,
          recipient: req.user._id,
          readBy: { $ne: req.user._id },
        });
        return { ...conv.toObject(), unreadCount };
      })
    );

    res.json({ conversations: enriched });
  } catch {
    res.status(500).json({ message: 'Failed to load conversations' });
  }
});

router.post('/conversations', requireAuth, async (req, res) => {
  try {
    const { recipientId } = req.body;
    if (!recipientId) return res.status(400).json({ message: 'recipientId is required' });

    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, recipientId], $size: 2 },
    })
      .populate('participants', USER_FIELDS)
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      });

    if (!conversation) {
      const created = await Conversation.create({
        participants: [req.user._id, recipientId],
        lastMessageAt: new Date(),
      });
      conversation = await Conversation.findById(created._id).populate('participants', USER_FIELDS);
    }

    res.json({ conversation: { ...conversation.toObject(), unreadCount: 0 } });
  } catch {
    res.status(500).json({ message: 'Failed to open conversation' });
  }
});

router.get('/conversations/:conversationId/messages', requireAuth, async (req, res) => {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) return res.status(404).json({ message: 'Conversation not found' });

    const messages = await Message.find({ conversation: conv._id })
      .sort({ createdAt: 1 })
      .populate('sender', 'name username avatar')
      .populate('recipient', 'name username avatar');

    res.json({ messages });
  } catch {
    res.status(500).json({ message: 'Failed to load messages' });
  }
});

router.post(
  '/conversations/:conversationId/messages',
  requireAuth,
  upload.single('image'),
  verifyUploadedMedia(),
  async (req, res) => {
    try {
      const conv = await Conversation.findOne({
        _id: req.params.conversationId,
        participants: req.user._id,
      });
      if (!conv) return res.status(404).json({ message: 'Conversation not found' });

      const recipientId = conv.participants.find((p) => !p.equals(req.user._id));
      const text = (req.body.text || '').trim();
      const image = req.file ? getUploadedUrl(req.file) : '';

      if (!text && !image) {
        return res.status(400).json({ message: 'Message cannot be empty' });
      }

      const onlineUsers = req.app.get('onlineUsers');
      const recipientOnline = onlineUsers?.has(recipientId.toString());

      const created = await Message.create({
        conversation: conv._id,
        sender: req.user._id,
        recipient: recipientId,
        text,
        image,
        readBy: [req.user._id],
        deliveredTo: recipientOnline ? [req.user._id, recipientId] : [req.user._id],
      });

      conv.lastMessage = created._id;
      conv.lastMessageAt = created.createdAt;
      await conv.save();

      const message = await Message.findById(created._id)
        .populate('sender', 'name username avatar')
        .populate('recipient', 'name username avatar');

      const emitToUser = req.app.get('emitToUser');
      emitToUser?.(recipientId.toString(), 'message:new', {
        conversationId: conv._id.toString(),
        message,
      });
      emitToUser?.(req.user._id.toString(), 'message:new', {
        conversationId: conv._id.toString(),
        message,
      });

      res.status(201).json({ message });
    } catch {
      res.status(500).json({ message: 'Failed to send message' });
    }
  }
);

router.post('/conversations/:conversationId/read', requireAuth, async (req, res) => {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) return res.status(404).json({ message: 'Conversation not found' });

    await Message.updateMany(
      {
        conversation: conv._id,
        recipient: req.user._id,
        readBy: { $ne: req.user._id },
      },
      { $addToSet: { readBy: req.user._id, deliveredTo: req.user._id } }
    );

    const otherId = conv.participants.find((p) => !p.equals(req.user._id));
    req.app.get('emitToUser')?.(otherId.toString(), 'messages:read', {
      conversationId: conv._id.toString(),
      readerId: req.user._id.toString(),
      readAt: new Date().toISOString(),
    });

    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: 'Failed to mark messages read' });
  }
});

router.post('/messages/:messageId/react', requireAuth, async (req, res) => {
  try {
    const { symbol } = req.body;
    const message = await Message.findById(req.params.messageId);
    if (!message) return res.status(404).json({ message: 'Message not found' });

    const isParticipant =
      message.sender.equals(req.user._id) || message.recipient.equals(req.user._id);
    if (!isParticipant) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'Not authorized to react to this message' },
        message: 'Not authorized to react to this message',
      });
    }

    const idx = message.reactions.findIndex((r) => r.user.equals(req.user._id));
    if (idx >= 0) {
      if (message.reactions[idx].symbol === symbol) {
        message.reactions.splice(idx, 1);
      } else {
        message.reactions[idx].symbol = symbol;
      }
    } else {
      message.reactions.push({ user: req.user._id, symbol });
    }

    await message.save();

    const emitToUser = req.app.get('emitToUser');
    const payload = {
      conversationId: message.conversation.toString(),
      messageId: message._id.toString(),
      reactions: message.reactions,
    };
    emitToUser?.(message.sender.toString(), 'message:reaction', payload);
    emitToUser?.(message.recipient.toString(), 'message:reaction', payload);

    res.json({ reactions: message.reactions });
  } catch {
    res.status(500).json({ message: 'Failed to react to message' });
  }
});

router.delete('/messages/:messageId', requireAuth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    if (!message.sender.equals(req.user._id)) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You can only unsend your own messages' },
        message: 'You can only unsend your own messages',
      });
    }

    const convId = message.conversation.toString();
    const recipientId = message.recipient.toString();
    await message.deleteOne();

    const emitToUser = req.app.get('emitToUser');
    emitToUser?.(req.user._id.toString(), 'message:deleted', {
      conversationId: convId,
      messageId: req.params.messageId,
    });
    emitToUser?.(recipientId, 'message:deleted', {
      conversationId: convId,
      messageId: req.params.messageId,
    });

    res.json({ deleted: true, id: req.params.messageId });
  } catch {
    res.status(500).json({ message: 'Failed to delete message' });
  }
});

export default router;
