import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: String,
      required: true,
      lowercase: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 500,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const postSchema = new mongoose.Schema(
  {
    postId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    author: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    mediaHash: {
      type: String,
      default: '',
    },
    mediaUrls: [
      {
        size: String,
        url: String,
      },
    ],
    isPremium: {
      type: Boolean,
      default: false,
      index: true,
    },
    price: {
      type: String,
      default: '0',
    },
    likesCount: {
      type: Number,
      default: 0,
    },
    likedBy: {
      type: [String],
      default: [],
      index: true,
    },
    commentsCount: {
      type: Number,
      default: 0,
    },
    sharesCount: {
      type: Number,
      default: 0,
    },
    impressionCount: {
      type: Number,
      default: 0,
      index: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    comments: [commentSchema],
  },
  {
    timestamps: true,
  }
);

// Compound indexes for feed queries
postSchema.index({ author: 1, timestamp: -1 });
postSchema.index({ isPremium: 1, timestamp: -1 });
postSchema.index({ timestamp: -1 });

const Post = mongoose.model('Post', postSchema);

export default Post;
