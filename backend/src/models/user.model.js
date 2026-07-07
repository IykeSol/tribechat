import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
 walletAddress: {
    type: String,
    unique: true,
    sparse: true, // Add this - allows multiple null values
    required: false, // Change to false
    lowercase: true,
    },
  email: {
    type: String,
    sparse: true,
    lowercase: true,
  },
  password: {
    type: String,
  },
  username: {
    type: String,
    required: true,
    unique: true,
    minlength: 3,
    maxlength: 30,
  },
  bio: {
    type: String,
    maxlength: 500,
  },
  profileImageUrl: String,
  coverImageUrl: String,
  isCreator: {
    type: Boolean,
    default: false,
  },
  verified: {
    type: Boolean,
    default: false,
  },
  authProvider: {
    type: String,
    enum: ['wallet', 'google', 'local'],
    default: 'wallet',
  },
  nonce: String,
  impressionCount: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

userSchema.index({ walletAddress: 1 });
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });

export default mongoose.model('User', userSchema);
