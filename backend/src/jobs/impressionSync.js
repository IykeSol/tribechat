import cron from 'node-cron';
import { redisClient } from '../config/redis.js';
import Post from '../features/posts/post.model.js';

export const startImpressionSyncJob = () => {
  // Run every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    try {
      console.log('🔄 Starting impression sync job...');
      
      const keys = await redisClient.keys('post:impressions:*');
      
      for (const key of keys) {
        const postId = key.split(':')[2];
        const impressionCount = await redisClient.get(key);
        
        if (impressionCount && parseInt(impressionCount) > 0) {
          await Post.findOneAndUpdate(
            { postId: parseInt(postId) },
            { $inc: { impressionCount: parseInt(impressionCount) } }
          );
          
          // Reset Redis counter after sync
          await redisClient.set(key, 0);
        }
      }
      
      console.log('✅ Impression sync completed');
    } catch (error) {
      console.error('❌ Impression sync error:', error);
    }
  });
};
