import mongoose from 'mongoose';

const purchaseSchema = new mongoose.Schema(
  {
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    seller: {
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
  },
  {
    timestamps: true,
  }
);

purchaseSchema.index({ buyer: 1, postId: 1 }, { unique: true });

const Purchase = mongoose.model('Purchase', purchaseSchema);

export default Purchase;
