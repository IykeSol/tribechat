export const NETWORK_CONFIG = {
  chainId: `0x${Number(import.meta.env.VITE_CHAIN_ID).toString(16)}`,
  chainName: import.meta.env.VITE_NETWORK_NAME,
  rpcUrls: [import.meta.env.VITE_RPC_URL],
  blockExplorerUrls: ['https://sepolia.etherscan.io'],
  nativeCurrency: {
    name: 'Sepolia ETH',
    symbol: 'ETH',
    decimals: 18,
  },
};

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
export const API_URL = import.meta.env.VITE_API_URL;
export const CDN_URL = import.meta.env.VITE_CDN_URL;
