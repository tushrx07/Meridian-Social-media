import express from 'express';
import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadMedia, verifyUploadedMedia, getUploadedUrl } from '../middleware/upload.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const router = express.Router();
const USER_FIELDS = 'name username avatar headline isOnline lastSeen verified';

function assertValidId(id, label = 'identifier') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', `Invalid ${label}`);
  }
}

router.get(
  '/conversations',
  requireAuth,
  asyncHandler(async (req, res) => {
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
  })
);

router.post(
  '/conversations',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { recipientId } = req.body;
    if (!recipientId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'recipientId is required');
    }
    assertValidId(recipientId, 'recipientId');

    const isSelf = String(recipientId) === String(req.user._id);
    let conversation = await Conversation.findOne(
      isSelf
        ? { participants: [req.user._id] }
        : { participants: { $all: [req.user._id, recipientId], $size: 2 } }
    )
      .populate('participants', USER_FIELDS)
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name username avatar' },
      });

    if (!conversation) {
      const created = await Conversation.create({
        participants: isSelf ? [req.user._id] : [req.user._id, recipientId],
        lastMessageAt: new Date(),
      });
      conversation = await Conversation.findById(created._id).populate('participants', USER_FIELDS);
    }

    res.json({ conversation: { ...conversation.toObject(), unreadCount: 0 } });
  })
);

router.get(
  '/conversations/:conversationId/messages',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertValidId(req.params.conversationId, 'conversationId');
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    const messages = await Message.find({ conversation: conv._id })
      .sort({ createdAt: 1 })
      .populate('sender', 'name username avatar')
      .populate('recipient', 'name username avatar');

    res.json({ messages });
  })
);

router.post(
  '/conversations/:conversationId/messages',
  requireAuth,
  uploadMedia.fields([
    { name: 'media', maxCount: 1 },
    { name: 'image', maxCount: 1 },
  ]),
  verifyUploadedMedia({ allowVideo: true, allowAudio: true }),
  asyncHandler(async (req, res) => {
    assertValidId(req.params.conversationId, 'conversationId');
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    const recipientId = conv.participants.find((p) => !p.equals(req.user._id)) || req.user._id;
    const text = (req.body.text || '').trim();
    const uploadedFile = req.files?.media?.[0] || req.files?.image?.[0] || req.file || null;
    const uploadedUrl = uploadedFile ? getUploadedUrl(uploadedFile) : '';
    const mediaType = uploadedFile ? uploadedFile.mediaKind || 'image' : '';
    const image = mediaType === 'image' ? uploadedUrl : '';

    if (!text && !uploadedUrl) {
      throw new AppError(400, 'EMPTY_MESSAGE', 'Message cannot be empty');
    }

    const onlineUsers = req.app.get('onlineUsers');
    const recipientOnline = onlineUsers?.has(recipientId.toString());

    const created = await Message.create({
      conversation: conv._id,
      sender: req.user._id,
      recipient: recipientId,
      text,
      image,
      mediaUrl: uploadedUrl,
      mediaType,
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
    if (recipientId.toString() !== req.user._id.toString()) {
      emitToUser?.(recipientId.toString(), 'message:new', {
        conversationId: conv._id.toString(),
        message,
      });
    }
    emitToUser?.(req.user._id.toString(), 'message:new', {
      conversationId: conv._id.toString(),
      message,
    });

    res.status(201).json({ message });
  })
);

router.post(
  '/conversations/:conversationId/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertValidId(req.params.conversationId, 'conversationId');
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }

    await Message.updateMany(
      {
        conversation: conv._id,
        recipient: req.user._id,
        readBy: { $ne: req.user._id },
      },
      { $addToSet: { readBy: req.user._id, deliveredTo: req.user._id } }
    );

    const otherId = conv.participants.find((p) => !p.equals(req.user._id));
    if (otherId) {
      req.app.get('emitToUser')?.(otherId.toString(), 'messages:read', {
        conversationId: conv._id.toString(),
        readerId: req.user._id.toString(),
        readAt: new Date().toISOString(),
      });
    }

    res.json({ ok: true });
  })
);

router.post(
  '/messages/:messageId/react',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertValidId(req.params.messageId, 'messageId');
    const { symbol } = req.body;
    const message = await Message.findById(req.params.messageId);
    if (!message) {
      throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
    }

    const isParticipant =
      message.sender.equals(req.user._id) || message.recipient.equals(req.user._id);
    if (!isParticipant) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to react to this message');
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
    if (!message.recipient.equals(message.sender)) {
      emitToUser?.(message.recipient.toString(), 'message:reaction', payload);
    }

    res.json({ reactions: message.reactions });
  })
);

router.delete(
  '/messages/:messageId',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertValidId(req.params.messageId, 'messageId');
    const message = await Message.findById(req.params.messageId);
    if (!message) {
      throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
    }
    if (!message.sender.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'You can only unsend your own messages');
    }

    const convId = message.conversation.toString();
    const recipientId = message.recipient.toString();
    await message.deleteOne();

    const emitToUser = req.app.get('emitToUser');
    emitToUser?.(req.user._id.toString(), 'message:deleted', {
      conversationId: convId,
      messageId: req.params.messageId,
    });
    if (recipientId !== req.user._id.toString()) {
      emitToUser?.(recipientId, 'message:deleted', {
        conversationId: convId,
        messageId: req.params.messageId,
      });
    }

    res.json({ deleted: true, id: req.params.messageId });
  })
);

export default router;
