import * as marketplaceService from './marketplace.service.js';

export const getTrendingCreators = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const creators = await marketplaceService.getTrendingCreators(limit);
    
    res.json(creators);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getAllCreators = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const result = await marketplaceService.getAllCreators(page, limit);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const searchCreators = async (req, res) => {
  try {
    const { q } = req.query;
    const limit = parseInt(req.query.limit) || 20;

    if (!q || q.trim().length === 0) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const creators = await marketplaceService.searchCreators(q, limit);
    
    res.json(creators);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
