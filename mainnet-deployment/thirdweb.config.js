const { bsc } = require("thirdweb/chains");

module.exports = {
  // Network configuration for BSC Mainnet (Thirdweb v5)
  chain: bsc,

  // Contract deployment settings
  contracts: {
    ParaselPaymentWithdraw: {
      contractPath: "../contracts/ParaselPaymentWithdraw.sol",
      contractName: "ParaselPaymentAndWithdraw",
      constructorArgs: [], // Will be populated dynamically in deploy script
    },
  },

  // Deployment options
  deploy: {
    gasLimit: 3000000, // Increased for mainnet safety
    gasPrice: "5000000000", // 5 Gwei - adjust based on network conditions
    confirmations: 3, // Wait for 3 confirmations on mainnet
    timeout: 300000, // 5 minutes timeout
  },

  // Verification settings for Etherscan API V2 (supports all EVM chains)
  verification: {
    enabled: true,
    apiKey: process.env.ETHERSCAN_API_KEY,
    explorerUrl: "https://api.etherscan.io/v2/api",
    apiVersion: "v2", // Etherscan API V2
  },

  // Security settings for mainnet
  security: {
    requireConfirmation: true,
    validateConstructorArgs: true,
    checkBalance: true,
    minimumBalance: "0.5", // Minimum 0.5 BNB required
  },

  // Thirdweb v5 client configuration
  client: {
    clientId: process.env.THIRDWEB_CLIENT_ID,
  },
};