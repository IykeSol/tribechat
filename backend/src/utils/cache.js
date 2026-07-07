import { redisClient } from '../config/redis.js';

export const getCache = async (key) => {
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Redis GET error:', error);
    return null;
  }
};

export const setCache = async (key, value, expirationInSeconds = 3600) => {
  try {
    await redisClient.setEx(key, expirationInSeconds, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('Redis SET error:', error);
    return false;
  }
};

export const deleteCache = async (key) => {
  try {
    await redisClient.del(key);
    return true;
  } catch (error) {
    console.error('Redis DELETE error:', error);
    return false;
  }
};

export const incrementCache = async (key) => {
  try {
    return await redisClient.incr(key);
  } catch (error) {
    console.error('Redis INCREMENT error:', error);
    return null;
  }
};

export const addToSortedSet = async (key, score, member) => {
  try {
    await redisClient.zAdd(key, { score, value: member });
    return true;
  } catch (error) {
    console.error('Redis ZADD error:', error);
    return false;
  }
};

export const getTrendingFromSortedSet = async (key, limit = 10) => {
  try {
    return await redisClient.zRange(key, 0, limit - 1, { REV: true });
  } catch (error) {
    console.error('Redis ZRANGE error:', error);
    return [];
  }
};
