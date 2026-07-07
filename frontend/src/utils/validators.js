export const validateWalletAddress = (address) => {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
};

export const validateUsername = (username) => {
  if (!username || username.length < 3 || username.length > 30) {
    return 'Username must be between 3 and 30 characters';
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return 'Username can only contain letters, numbers, and underscores';
  }
  return null;
};

export const validatePostContent = (content) => {
  if (!content || content.trim().length === 0) {
    return 'Post content cannot be empty';
  }
  if (content.length > 2000) {
    return 'Post content exceeds maximum length of 2000 characters';
  }
  return null;
};
