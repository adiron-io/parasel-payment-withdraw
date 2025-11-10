#!/bin/bash

# BSC Mainnet Contract Verification Script using Etherscan API V2
# This script provides an easy way to verify contracts on BSC Mainnet

set -e  # Exit on any error

echo "🔍 BSC Mainnet Contract Verification with Etherscan API V2"
echo "=========================================================="

# Check if mainnet.env exists
if [ ! -f "mainnet.env" ]; then
    echo "❌ Error: mainnet.env file not found"
    echo ""
    echo "💡 Setup instructions:"
    echo "   1. Copy the example: cp mainnet.env.example mainnet.env"
    echo "   2. Edit mainnet.env with your actual values"
    echo "   3. Ensure ETHERSCAN_API_KEY is set (get from https://etherscan.io/apis)"
    echo ""
    exit 1
fi

# Check if deployment-info.json exists
if [ ! -f "deployment-info.json" ]; then
    echo "❌ Error: deployment-info.json not found"
    echo ""
    echo "💡 Deploy the contract first:"
    echo "   npm run deploy"
    echo ""
    exit 1
fi

# Load environment variables
source mainnet.env

# Check if ETHERSCAN_API_KEY is set
if [ -z "$ETHERSCAN_API_KEY" ]; then
    echo "❌ Error: ETHERSCAN_API_KEY not set in mainnet.env"
    echo ""
    echo "💡 Get your Etherscan API V2 key:"
    echo "   1. Visit: https://etherscan.io/apis"
    echo "   2. Create an account and generate an API key"
    echo "   3. Add ETHERSCAN_API_KEY=your_key_here to mainnet.env"
    echo "   4. This key works for BSC, Ethereum, Polygon, and 50+ EVM chains"
    echo ""
    exit 1
fi

# Extract contract address from deployment info
CONTRACT_ADDRESS=$(node -e "
const fs = require('fs');
const deploymentInfo = JSON.parse(fs.readFileSync('deployment-info.json', 'utf8'));
console.log(deploymentInfo.contractAddress);
")

echo "📍 Contract Address: $CONTRACT_ADDRESS"
echo "🔗 Block Explorer: https://bscscan.com/address/$CONTRACT_ADDRESS"
echo "🌐 Network: BSC Mainnet (Chain ID: 56)"
echo "🔑 Using Etherscan API V2"
echo ""

# Change to project root directory to run Hardhat
cd ..

echo "🚀 Running Hardhat verification with Etherscan API V2..."
echo ""

# Run the TypeScript verification script using ts-node
npx ts-node mainnet-deployment/verify-etherscan.ts

echo ""
echo "✅ Verification script completed!"
echo "📋 Check Block Explorer: https://bscscan.com/address/$CONTRACT_ADDRESS#code"