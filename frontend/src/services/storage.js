export const setAuthToken = (token) => {
  localStorage.setItem('authToken', token);
};

export const getAuthToken = () => {
  return localStorage.getItem('authToken');
};

export const removeAuthToken = () => {
  localStorage.removeItem('authToken');
};

export const setWalletAddress = (address) => {
  localStorage.setItem('walletAddress', address.toLowerCase());
};

export const getWalletAddress = () => {
  return localStorage.getItem('walletAddress');
};

export const removeWalletAddress = () => {
  localStorage.removeItem('walletAddress');
};

export const clearStorage = () => {
  localStorage.clear();
};
