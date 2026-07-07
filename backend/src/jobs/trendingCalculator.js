import cron from 'node-cron';
import Post from '../features/posts/post.model.js';
import UserProfile from '../features/users/user.model.js';
import { addToSortedSet } from '../utils/cache.js';

export const startTrendingCalculatorJob = () => {
  // Run every 10 minutes
  cron.schedule('*/10 * * * *', async () => {
    try {
      console.log('🔄 Calculating trending scores...');
      
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      // Get all creators
      const creators = await UserProfile.find({ isCreator: true });
      
      for (const creator of creators) {
        // Get recent posts by this creator
        const recentPosts = await Post.find({
          author: creator.walletAddress,
          timestamp: { $gte: oneDayAgo },
        });
        
        // Calculate trending score
        let score = 0;
        
        for (const post of recentPosts) {
          score += post.likesCount * 2;
          score += post.commentsCount * 3;
          score += post.sharesCount * 4;
          score += post.impressionCount * 0.1;
        }
        
        // Add impression growth rate
        score += creator.impressionCount * 0.5;
        
        // Update trending sorted set
        await addToSortedSet('trending:creators', score, creator.walletAddress);
      }
      
      console.log('✅ Trending scores updated');
    } catch (error) {
      console.error('❌ Trending calculator error:', error);
    }
  });
};
