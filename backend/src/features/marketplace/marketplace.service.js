import UserProfile from '../users/user.model.js';
import { getTrendingFromSortedSet, addToSortedSet, getCache, setCache } from '../../utils/cache.js';

export const getTrendingCreators = async (limit = 20) => {
  try {
    const cacheKey = 'marketplace:trending';
    const cached = await getCache(cacheKey);
    
    if (cached) {
      return cached;
    }

    // Get trending creator addresses from Redis sorted set
    const trendingAddresses = await getTrendingFromSortedSet('trending:creators', limit);
    
    if (trendingAddresses.length === 0) {
      // Fallback: Get creators with most impressions
      const creators = await UserProfile.find({ isCreator: true })
        .sort({ impressionCount: -1 })
        .limit(limit)
        .lean();
      
      await setCache(cacheKey, creators, 600); // 10 min cache
      return creators;
    }

    // Fetch full creator profiles
    const creators = await UserProfile.find({
      walletAddress: { $in: trendingAddresses }
    }).lean();

    await setCache(cacheKey, creators, 600);
    return creators;
  } catch (error) {
    throw error;
  }
};

export const getAllCreators = async (page = 1, limit = 20) => {
  try {
    const skip = (page - 1) * limit;
    
    const creators = await UserProfile.find({ isCreator: true })
      .sort({ impressionCount: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await UserProfile.countDocuments({ isCreator: true });

    return {
      creators,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalCreators: total,
        hasMore: skip + creators.length < total,
      },
    };
  } catch (error) {
    throw error;
  }
};

export const searchCreators = async (query, limit = 20) => {
  try {
    const creators = await UserProfile.find({
      isCreator: true,
      $or: [
        { username: { $regex: query, $options: 'i' } },
        { bio: { $regex: query, $options: 'i' } },
      ],
    })
      .limit(limit)
      .lean();

    return creators;
  } catch (error) {
    throw error;
  }
};

export const updateTrendingScore = async (creatorAddress, score) => {
  try {
    await addToSortedSet('trending:creators', score, creatorAddress.toLowerCase());
    return true;
  } catch (error) {
    throw error;
  }
};
