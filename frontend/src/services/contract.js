import { ethers } from 'ethers';
import { CONTRACT_ADDRESS } from '../utils/constants';
import CreatorKeysABI from '../../../contracts/abi/CreatorKeys.json';

export const getProvider = () => {
  if (!window.ethereum) throw new Error('MetaMask not installed');
  return new ethers.BrowserProvider(window.ethereum);
};

export const getSigner = async () => {
  const provider = getProvider();
  return await provider.getSigner();
};

export const getContract = async () => {
  const signer = await getSigner();
  return new ethers.Contract(CONTRACT_ADDRESS, CreatorKeysABI, signer);
};

export const getReadOnlyContract = () => {
  const provider = getProvider();
  return new ethers.Contract(CONTRACT_ADDRESS, CreatorKeysABI, provider);
};

// Contract Read Functions
export const getUserFromContract = async (address) => {
  const contract = getReadOnlyContract();
  return await contract.getUser(address);
};

export const getPostFromContract = async (postId) => {
  const contract = getReadOnlyContract();
  return await contract.getPost(postId);
};

export const getCreatorEarnings = async (address) => {
  const contract = getReadOnlyContract();
  return await contract.getCreatorEarnings(address);
};

export const getKeyHoldings = async (address) => {
  const contract = getReadOnlyContract();
  return await contract.getKeyHoldings(address);
};

export const getPostHoldings = async (address) => {
  const contract = getReadOnlyContract();
  return await contract.getPostHoldings(address);
};

// Contract Write Functions
export const registerUser = async (name, userType) => {
  const contract = await getContract();
  const tx = await contract.registerUser(name, userType);
  return await tx.wait();
};

export const createPostOnChain = async (content, mediaHash, isPremium, price) => {
  const contract = await getContract();
  const priceInWei = isPremium ? ethers.parseEther(price.toString()) : 0;
  const tx = await contract.createPost(content, mediaHash, isPremium, priceInWei);
  return await tx.wait();
};

export const purchasePost = async (postId, price) => {
  const contract = await getContract();
  const tx = await contract.purchasePost(postId, { value: ethers.parseEther(price.toString()) });
  return await tx.wait();
};

export const issueKeys = async (amount) => {
  const contract = await getContract();
  const tx = await contract.issueKeys(amount);
  return await tx.wait();
};

export const setKeyPrice = async (price) => {
  const contract = await getContract();
  const priceInWei = ethers.parseEther(price.toString());
  const tx = await contract.setKeyPrice(priceInWei);
  return await tx.wait();
};

export const purchaseKeys = async (creatorAddress, amount, totalPrice) => {
  const contract = await getContract();
  const tx = await contract.purchaseKeys(creatorAddress, amount, {
    value: ethers.parseEther(totalPrice.toString()),
  });
  return await tx.wait();
};

export const tipCreator = async (creatorAddress, amount) => {
  const contract = await getContract();
  const tx = await contract.tipCreator(creatorAddress, { 
    value: ethers.parseEther(amount.toString()) 
  });
  return await tx.wait();
};

export const withdrawEarnings = async () => {
  const contract = await getContract();
  const tx = await contract.withdrawEarnings();
  return await tx.wait();
};

export const likePostOnChain = async (postId) => {
  const contract = await getContract();
  const tx = await contract.likePost(postId);
  return await tx.wait();
};

export const unlikePostOnChain = async (postId) => {
  const contract = await getContract();
  const tx = await contract.unlikePost(postId);
  return await tx.wait();
};

export const sharePostOnChain = async (postId) => {
  const contract = await getContract();
  const tx = await contract.sharePost(postId);
  return await tx.wait();
};

export const commentPostOnChain = async (postId, content) => {
  const contract = await getContract();
  const tx = await contract.commentPost(postId, content);
  return await tx.wait();
};
