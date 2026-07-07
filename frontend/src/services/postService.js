import axios from 'axios';

const API_URL = `${import.meta.env.VITE_API_URL}/posts`;

const getAuthHeader = () => {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const likePost = async (postId) => {
  const response = await axios.post(
    `${API_URL}/${postId}/like`,
    {},
    { headers: getAuthHeader() }
  );
  return response.data;
};

export const getComments = async (postId) => {
  const response = await axios.get(`${API_URL}/${postId}/comments`);
  return response.data;
};

export const addComment = async (postId, content) => {
  const response = await axios.post(
    `${API_URL}/${postId}/comment`,
    { content },
    { headers: getAuthHeader() }
  );
  return response.data;
};

export const tipPost = async (postId, amount, transactionHash, message = '') => {
  const response = await axios.post(
    `${API_URL}/${postId}/tip`,
    { amount, transactionHash, message },
    { headers: getAuthHeader() }
  );
  return response.data;
};

export const purchasePost = async (postId, transactionHash, amount) => {
  const response = await axios.post(
    `${API_URL}/${postId}/purchase`,
    { transactionHash, amount },
    { headers: getAuthHeader() }
  );
  return response.data;
};

export const checkPurchase = async (postId) => {
  const response = await axios.get(
    `${API_URL}/${postId}/has-purchased`,
    { headers: getAuthHeader() }
  );
  return response.data;
};
