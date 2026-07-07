import mongoose from 'mongoose';

const tipSchema = new mongoose.Schema(
  {
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    postId: {
      type: Number,
      required: true,
    },
    amount: {
      type: String,
      required: true,
    },
    transactionHash: {
      type: String,
      required: true,
      unique: true,
    },
    message: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

tipSchema.index({ to: 1, createdAt: -1 });
tipSchema.index({ from: 1, createdAt: -1 });

const Tip = mongoose.model('Tip', tipSchema);

export default Tip;
