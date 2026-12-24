import mongoose from 'mongoose';

const reactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['like', 'love', 'care', 'haha', 'wow', 'sad', 'angry', 'endorse', 'insightful', 'applaud', 'bookmark'],
      default: 'like',
    },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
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
    content: { type: String, trim: true, maxlength: 4000, default: '' },
    image: { type: String, default: '' },
    tags: [{ type: String, trim: true, lowercase: true }],
    reactions: [reactionSchema],
    comments: [commentSchema],
  },
  { timestamps: true }
);

postSchema.index({ createdAt: -1 });

export default mongoose.model('Post', postSchema);
