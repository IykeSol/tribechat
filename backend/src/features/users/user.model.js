import mongoose from 'mongoose';

const userProfileSchema = new mongoose.Schema(
  {
    walletAddress: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    bio: {
      type: String,
      maxlength: 500,
      default: '',
    },
    profileImageUrl: {
      type: String,
      default: '',
    },
    coverImageUrl: {
      type: String,
      default: '',
    },
    verified: {
      type: Boolean,
      default: false,
    },
    impressionCount: {
      type: Number,
      default: 0,
    },
    lastProfileImageUpdate: {
      type: Date,
      default: null,
    },
    lastUsernameUpdate: {
      type: Date,
      default: null,
    },
    isCreator: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const UserProfile = mongoose.model('UserProfile', userProfileSchema);

export default UserProfile;
