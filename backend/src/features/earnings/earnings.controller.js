import * as earningsService from './earnings.service.js';

export const getMyEarnings = async (req, res) => {
  try {
    const creatorAddress = req.walletAddress;
    const earnings = await earningsService.getCreatorEarnings(creatorAddress);
    
    res.json(earnings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getMyEarningsHistory = async (req, res) => {
  try {
    const creatorAddress = req.walletAddress;
    const history = await earningsService.getEarningsHistory(creatorAddress);
    
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getMyKeyHoldings = async (req, res) => {
  try {
    const userAddress = req.walletAddress;
    const holdings = await earningsService.getKeyHoldings(userAddress);
    
    res.json(holdings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getMyPostHoldings = async (req, res) => {
  try {
    const userAddress = req.walletAddress;
    const holdings = await earningsService.getPostHoldings(userAddress);
    
    res.json(holdings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const checkPostAccess = async (req, res) => {
  try {
    const { postId, postAuthor } = req.params;
    const userAddress = req.walletAddress;

    const access = await earningsService.checkPostAccess(userAddress, postId, postAuthor);
    
    res.json(access);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
