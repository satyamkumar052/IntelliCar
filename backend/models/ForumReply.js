import mongoose from 'mongoose';

const ForumReplySchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ForumPost',
      required: true,
    },
    content: {
      type: String,
      maxlength: 8000,
      required: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

ForumReplySchema.index({ post: 1, createdAt: 1 });
export default mongoose.model('ForumReply', ForumReplySchema);
