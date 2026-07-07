import { ethers } from 'ethers';
import { readFileSync } from 'fs';
import { config } from '../../config/env.js';
import { getCache, setCache } from '../../utils/cache.js';

let contractInstance = null;

const getContract = () => {
  if (contractInstance) {
    return contractInstance;
  }

  const provider = new ethers.JsonRpcProvider(config.rpcUrl);
  const abi = JSON.parse(readFileSync(config.contractAbiPath, 'utf-8'));
  contractInstance = new ethers.Contract(config.contractAddress, abi, provider);
  
  return contractInstance;
};

export const getCreatorEarnings = async (creatorAddress) => {
  try {
    const cacheKey = `earnings:${creatorAddress.toLowerCase()}`;
    const cached = await getCache(cacheKey);
    
    if (cached) {
      return cached;
    }

    const contract = getContract();
    const earnings = await contract.getCreatorEarnings(creatorAddress);
    const earningsInEth = ethers.formatEther(earnings);

    const result = {
      walletAddress: creatorAddress.toLowerCase(),
      earnings: earningsInEth,
      earningsWei: earnings.toString(),
    };

    await setCache(cacheKey, result, 300); // 5 min cache
    return result;
  } catch (error) {
    throw error;
  }
};

export const getEarningsHistory = async (creatorAddress) => {
  try {
    const cacheKey = `earnings:history:${creatorAddress.toLowerCase()}`;
    const cached = await getCache(cacheKey);
    
    if (cached) {
      return cached;
    }

    const contract = getContract();
    const history = await contract.getEarningsHistory(creatorAddress);

    const formattedHistory = history.map((record) => ({
      amount: ethers.formatEther(record.amount),
      amountWei: record.amount.toString(),
      timestamp: new Date(Number(record.timestamp) * 1000).toISOString(),
      source: ['Post Sale', 'Key Purchase', 'Tip'][record.source],
    }));

    await setCache(cacheKey, formattedHistory, 300);
    return formattedHistory;
  } catch (error) {
    throw error;
  }
};

export const getKeyHoldings = async (userAddress) => {
  try {
    const contract = getContract();
    const holdings = await contract.getKeyHoldings(userAddress);

    const formattedHoldings = holdings.map((holding) => ({
      creator: holding.creator.toLowerCase(),
      quantity: holding.quantity.toString(),
      purchasePrice: ethers.formatEther(holding.purchasePrice),
      purchaseDate: new Date(Number(holding.purchaseDate) * 1000).toISOString(),
    }));

    return formattedHoldings;
  } catch (error) {
    throw error;
  }
};

export const getPostHoldings = async (userAddress) => {
  try {
    const contract = getContract();
    const holdings = await contract.getPostHoldings(userAddress);

    const formattedHoldings = holdings.map((holding) => ({
      postId: holding.postId.toString(),
      purchasePrice: ethers.formatEther(holding.purchasePrice),
      purchaseDate: new Date(Number(holding.purchaseDate) * 1000).toISOString(),
    }));

    return formattedHoldings;
  } catch (error) {
    throw error;
  }
};

export const checkPostAccess = async (userAddress, postId, postAuthor) => {
  try {
    const contract = getContract();
    
    // Check if user owns creator keys
    const keyHoldings = await contract.getKeyHoldings(userAddress);
    const ownsCreatorKey = keyHoldings.some(
      (holding) => holding.creator.toLowerCase() === postAuthor.toLowerCase() && holding.quantity > 0
    );

    if (ownsCreatorKey) {
      return { hasAccess: true, reason: 'Owns creator key' };
    }

    // Check if user purchased the post
    const postHoldings = await contract.getPostHoldings(userAddress);
    const ownedPost = postHoldings.some(
      (holding) => holding.postId.toString() === postId.toString()
    );

    if (ownedPost) {
      return { hasAccess: true, reason: 'Purchased post' };
    }

    return { hasAccess: false, reason: 'No access' };
  } catch (error) {
    throw error;
  }
};
