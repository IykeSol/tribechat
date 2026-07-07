import UserProfile from './user.model.js';
import { getCache, setCache, deleteCache } from '../../utils/cache.js';

export const createUserProfile = async (walletAddress, username, isCreator = false) => {
  try {
    const existingUser = await UserProfile.findOne({ walletAddress: walletAddress.toLowerCase() });
    if (existingUser) {
      throw new Error('User profile already exists');
    }

    const existingUsername = await UserProfile.findOne({ username });
    if (existingUsername) {
      throw new Error('Username already taken');
    }

    const userProfile = await UserProfile.create({
      walletAddress: walletAddress.toLowerCase(),
      username,
      isCreator,
    });

    await setCache(`user:${walletAddress.toLowerCase()}`, userProfile, 900); // 15 min cache
    return userProfile;
  } catch (error) {
    throw error;
  }
};

export const getUserProfile = async (walletAddress) => {
  try {
    const cacheKey = `user:${walletAddress.toLowerCase()}`;
    const cached = await getCache(cacheKey);
    
    if (cached) {
      return cached;
    }

    const userProfile = await UserProfile.findOne({ walletAddress: walletAddress.toLowerCase() });
    
    if (userProfile) {
      await setCache(cacheKey, userProfile, 900);
    }

    return userProfile;
  } catch (error) {
    throw error;
  }
};

export const getUserByUsername = async (username) => {
  try {
    return await UserProfile.findOne({ username });
  } catch (error) {
    throw error;
  }
};

export const updateUserProfile = async (walletAddress, updateData) => {
  try {
    const userProfile = await UserProfile.findOneAndUpdate(
      { walletAddress: walletAddress.toLowerCase() },
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!userProfile) {
      throw new Error('User profile not found');
    }

    await deleteCache(`user:${walletAddress.toLowerCase()}`);
    return userProfile;
  } catch (error) {
    throw error;
  }
};

export const updateProfileImage = async (walletAddress, imageUrl) => {
  try {
    const user = await UserProfile.findOne({ walletAddress: walletAddress.toLowerCase() });
    
    if (!user) {
      throw new Error('User not found');
    }

    const now = new Date();
    const lastUpdate = user.lastProfileImageUpdate;

    if (lastUpdate) {
      const hoursSinceLastUpdate = (now - lastUpdate) / (1000 * 60 * 60);
      if (hoursSinceLastUpdate < 24) {
        throw new Error('Profile image can only be updated once every 24 hours');
      }
    }

    user.profileImageUrl = imageUrl;
    user.lastProfileImageUpdate = now;
    await user.save();

    await deleteCache(`user:${walletAddress.toLowerCase()}`);
    return user;
  } catch (error) {
    throw error;
  }
};

export const updateUsername = async (walletAddress, newUsername) => {
  try {
    const user = await UserProfile.findOne({ walletAddress: walletAddress.toLowerCase() });
    
    if (!user) {
      throw new Error('User not found');
    }

    const now = new Date();
    const lastUpdate = user.lastUsernameUpdate;

    if (lastUpdate) {
      const daysSinceLastUpdate = (now - lastUpdate) / (1000 * 60 * 60 * 24);
      if (daysSinceLastUpdate < 7) {
        throw new Error('Username can only be updated once every 7 days');
      }
    }

    const existingUsername = await UserProfile.findOne({ username: newUsername });
    if (existingUsername && existingUsername.walletAddress !== walletAddress.toLowerCase()) {
      throw new Error('Username already taken');
    }

    user.username = newUsername;
    user.lastUsernameUpdate = now;
    await user.save();

    await deleteCache(`user:${walletAddress.toLowerCase()}`);
    return user;
  } catch (error) {
    throw error;
  }
};

export const incrementImpressions = async (walletAddress, count = 1) => {
  try {
    const user = await UserProfile.findOneAndUpdate(
      { walletAddress: walletAddress.toLowerCase() },
      { $inc: { impressionCount: count } },
      { new: true }
    );

    await deleteCache(`user:${walletAddress.toLowerCase()}`);
    return user;
  } catch (error) {
    throw error;
  }
};

export const setVerificationStatus = async (walletAddress, verified) => {
  try {
    const user = await UserProfile.findOneAndUpdate(
      { walletAddress: walletAddress.toLowerCase() },
      { verified },
      { new: true }
    );

    if (!user) {
      throw new Error('User not found');
    }

    await deleteCache(`user:${walletAddress.toLowerCase()}`);
    return user;
  } catch (error) {
    throw error;
  }
};
