import axios from 'axios';
import { API_URL } from '../utils/constants';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const getNonce = (walletAddress) => api.post('/users/auth/nonce', { walletAddress });
export const verifySignature = (walletAddress, signature) => 
  api.post('/users/auth/verify', { walletAddress, signature });

// User Profile
export const createProfile = (username, isCreator) => 
  api.post('/users/profile', { username, isCreator });
export const getProfile = (address) => api.get(`/users/profile/${address}`);
export const getMyProfile = () => api.get('/users/profile/me');
export const updateProfile = (data) => api.put('/users/profile', data);
export const updateUsername = (username) => api.put('/users/profile/username', { username });

// Follow system
export const followUser = (id) => api.post(`/users/${id}/follow`);
export const unfollowUser = (id) => api.delete(`/users/${id}/follow`);
export const getFollowers = (id) => api.get(`/users/${id}/followers`);
export const getFollowing = (id) => api.get(`/users/${id}/following`);
export const getUserHoldings = (id) => api.get(`/users/${id}/holdings`);

// Messages (DMs)
export const getConversations = () => api.get('/messages/conversations');
export const startConversation = (userId) => api.post('/messages/conversations', { userId });
export const getMessages = (conversationId) => api.get(`/messages/conversations/${conversationId}/messages`);
export const sendMessage = (conversationId, content) =>
  api.post(`/messages/conversations/${conversationId}/messages`, { content });
export const getUnreadCount = () => api.get('/messages/unread');

// Premium / Blue tick
export const getPremiumStatus = () => api.get('/users/premium/status');
export const subscribePremium = (txHash, tier = 'premium') => api.post('/users/premium/subscribe', { txHash, tier });

// Suggestions & search
export const getSuggestions = () => api.get('/users/suggestions');
export const search = (q) => api.get(`/search?q=${encodeURIComponent(q)}`);

// Notifications
export const getNotifications = () => api.get('/notifications');
export const getUnreadNotifications = () => api.get('/notifications/unread');
export const markNotificationsRead = () => api.post('/notifications/read');

// Creator keys
export const enableCreator = (payload) => api.post('/users/creator/enable', payload);
export const getCreatorKey = (id) => api.get(`/users/${id}/key`);
export const holdsKey = (creatorId) => api.get(`/users/keys/holds/${creatorId}`);
export const buyKey = (id, payload) => api.post(`/users/${id}/keys/buy`, payload);

// Edit a post (author only)
export const updatePost = (postId, data) => api.put(`/posts/${postId}`, data);

// Posts
export const createPost = (postData) => api.post('/posts', postData);
export const getPost = (postId) => api.get(`/posts/${postId}`);
export const getFeed = (page = 1, limit = 20) => 
  api.get(`/posts/feed?page=${page}&limit=${limit}`);
export const getUserPosts = (address, page = 1) => 
  api.get(`/posts/user/${address}?page=${page}`);
export const getTrendingPosts = (limit = 10) => api.get(`/posts/trending?limit=${limit}`);

// Post Interactions
export const recordImpression = (postId) => api.post(`/posts/${postId}/impression`);
export const likePost = (postId) => api.post(`/posts/${postId}/like`);
export const unlikePost = (postId) => api.delete(`/posts/${postId}/like`);
export const sharePost = (postId) => api.post(`/posts/${postId}/share`);
export const addComment = (postId, content) => api.post(`/posts/${postId}/comment`, { content });
export const getComments = (postId) => api.get(`/posts/${postId}/comments`);

// Marketplace
export const getTrendingCreators = (limit = 20) => 
  api.get(`/marketplace/trending?limit=${limit}`);
export const getAllCreators = (page = 1) => api.get(`/marketplace/creators?page=${page}`);
export const searchCreators = (query) => api.get(`/marketplace/search?q=${query}`);

// Earnings
export const getMyEarnings = () => api.get('/earnings/me');
export const getMyEarningsHistory = () => api.get('/earnings/me/history');
export const getMyKeyHoldings = () => api.get('/earnings/keys/holdings');
export const getMyPostHoldings = () => api.get('/earnings/posts/holdings');
export const checkPostAccess = (postId, postAuthor) => 
  api.get(`/earnings/access/${postId}/${postAuthor}`);

// Upload
export const uploadProfileImage = (file) => {
  const formData = new FormData();
  formData.append('image', file);
  return api.post('/upload/profile-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const uploadPostMedia = (file, postId) => {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('postId', postId);
  return api.post('/upload/post-media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// Upload (add this with the other upload functions)
export const uploadImage = (formData) => {
  return api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export default api;
