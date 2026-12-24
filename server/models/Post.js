import mongoose from 'mongoose';

const reactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: [
        'like',
        'love',
        'care',
        'haha',
        'wow',
        'sad',
        'angry',
        'endorse',
        'insightful',
        'applaud',
        'bookmark',
      ],
      default: 'like',
    },
  },
  { _id: false }
);

const mediaItemSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video'], default: 'image' },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    alt: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    parent: { type: mongoose.Schema.Types.ObjectId, default: null },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    editedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['Dispatch', 'Analysis', 'Milestone', 'Dialogue', 'Visual'],
      default: 'Dispatch',
    },
    content: { type: String, trim: true, maxlength: 2200, default: '' },
    image: { type: String, default: '' },
    media: { type: [mediaItemSchema], default: [] },
    tags: [{ type: String, trim: true, lowercase: true }],
    mentions: [{ type: String, trim: true, lowercase: true }],
    location: { type: String, trim: true, maxlength: 80, default: '' },
    commentsDisabled: { type: Boolean, default: false },
    hideLikes: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
    reactions: [reactionSchema],
    comments: [commentSchema],
  },
  { timestamps: true }
);

postSchema.index({ createdAt: -1, _id: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ tags: 1, createdAt: -1 });

export default mongoose.model('Post', postSchema);
