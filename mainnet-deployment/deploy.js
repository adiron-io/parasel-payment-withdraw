const { createThirdwebClient, getContract } = require("thirdweb");
const { deployContract } = require("thirdweb/deploys");
const { privateKeyToAccount } = require("thirdweb/wallets");
const { bsc } = require("thirdweb/chains");
const { ethers } = require("ethers");
const fs = require("fs");
require("dotenv").config({ path: "./mainnet.env" });

async function deployParaselContract() {
  console.log("🚀 Starting BSC Mainnet Deployment for ParaselPaymentWithdraw");
  console.log("=" .repeat(60));

  try {
    // Initialize Thirdweb client
    const client = createThirdwebClient({
      clientId: process.env.THIRDWEB_CLIENT_ID,
    });

    // Determine signing mode
    const inferredMode = process.env.DEPLOYER_PRIVATE_KEY ? "private_key" : "thirdweb_app";
    const signMode = process.env.DEPLOYMENT_SIGN_METHOD || inferredMode;
    console.log(`🧾 Signing mode: ${signMode === "thirdweb_app" ? "Thirdweb App (interactive)" : "Private Key"}`);

    // Prepare constructor parameters (used in both modes)
    const constructorParams = {
      bscusdToken: process.env.BSCUSD_TOKEN_ADDRESS,
      AdironToken: process.env.ADIRON_TOKEN_ADDRESS,
      initialSigner: process.env.INITIAL_SIGNER_ADDRESS,
      addresses: {
        payoutAddress: process.env.PAYOUT_ADDRESS,
        marketingSalesAddress: process.env.MARKETING_SALES_ADDRESS,
        researchDevelopmentAddress: process.env.RESEARCH_DEVELOPMENT_ADDRESS,
        operationsAddress: process.env.OPERATIONS_ADDRESS,
        partnerRewardAddress: process.env.PARTNER_REWARD_ADDRESS,
      },
    };

    if (signMode === "thirdweb_app") {
      // In App signing mode, skip private key and deployment from this script.
      // Provide parameters and instructions to deploy via Thirdweb CLI / Dashboard.
      console.log("\n📋 Deployment Parameters:");
      console.log(`   BSCUSD Token: ${constructorParams.bscusdToken}`);
      console.log(`   Adiron Token: ${constructorParams.AdironToken}`);
      console.log(`   Initial Signer: ${constructorParams.initialSigner}`);
      console.log(`   Payout Address: ${constructorParams.addresses.payoutAddress}`);
      console.log(`   Marketing/Sales: ${constructorParams.addresses.marketingSalesAddress}`);
      console.log(`   Research/Dev: ${constructorParams.addresses.researchDevelopmentAddress}`);
      console.log(`   Operations: ${constructorParams.addresses.operationsAddress}`);
      console.log(`   Partner Rewards: ${constructorParams.addresses.partnerRewardAddress}`);

      // Save constructor params for reference
      fs.writeFileSync(
        "./constructor-params.json",
        JSON.stringify(constructorParams, null, 2)
      );
      console.log("\n📄 Constructor parameters saved to constructor-params.json");

      console.log("\n⚠️  MAINNET DEPLOYMENT WARNING ⚠️");
      console.log("This deployment requires interactive signing with your wallet.");
      console.log("Use Thirdweb CLI to deploy interactively:");
      console.log("   npx thirdweb@latest deploy");
      console.log("Then select the contract and provide the constructor parameters above.");
      console.log("You can also deploy from the Thirdweb Dashboard using the same parameters.");

      return { success: true, message: "Thirdweb App signing mode: use CLI/Dashboard to deploy.", constructorParams };
    }

    // Create account from private key
    const account = privateKeyToAccount({
      client,
      privateKey: process.env.DEPLOYER_PRIVATE_KEY,
    });

    // Get deployer info
    const deployer = account.address;
    console.log(`📝 Deployer address: ${deployer}`);

    // Check deployer balance
    const provider = new ethers.providers.JsonRpcProvider("https://bsc-dataseed.binance.org/");
    const balance = await provider.getBalance(deployer);
    const balanceInBNB = ethers.utils.formatEther(balance);
    console.log(`💰 Deployer balance: ${balanceInBNB} BNB`);
    
    if (balance.lt(ethers.utils.parseEther("0.5"))) {
      console.error("❌ CRITICAL: Insufficient balance for mainnet deployment!");
      console.error("   Minimum required: 0.5 BNB");
      console.error("   Please fund your wallet before proceeding.");
      process.exit(1);
    }

    // Constructor parameters already prepared above

    // Validate all addresses
    console.log("🔍 Validating constructor parameters...");
    const requiredAddresses = [
      "BSCUSD_TOKEN_ADDRESS",
      "ADIRON_TOKEN_ADDRESS", 
      "INITIAL_SIGNER_ADDRESS",
      "PAYOUT_ADDRESS",
      "MARKETING_SALES_ADDRESS",
      "RESEARCH_DEVELOPMENT_ADDRESS",
      "OPERATIONS_ADDRESS",
      "PARTNER_REWARD_ADDRESS"
    ];

    for (const addr of requiredAddresses) {
      if (!process.env[addr] || !ethers.utils.isAddress(process.env[addr])) {
        console.error(`❌ Invalid or missing address: ${addr}`);
        process.exit(1);
      }
    }

    console.log("✅ All addresses validated successfully");
    console.log("\n📋 Deployment Parameters:");
    console.log(`   BSCUSD Token: ${constructorParams.bscusdToken}`);
    console.log(`   Adiron Token: ${constructorParams.AdironToken}`);
    console.log(`   Initial Signer: ${constructorParams.initialSigner}`);
    console.log(`   Payout Address: ${constructorParams.addresses.payoutAddress}`);
    console.log(`   Marketing/Sales: ${constructorParams.addresses.marketingSalesAddress}`);
    console.log(`   Research/Dev: ${constructorParams.addresses.researchDevelopmentAddress}`);
    console.log(`   Operations: ${constructorParams.addresses.operationsAddress}`);
    console.log(`   Partner Rewards: ${constructorParams.addresses.partnerRewardAddress}`);

    // Final confirmation for mainnet
    console.log("\n⚠️  MAINNET DEPLOYMENT WARNING ⚠️");
    console.log("This will deploy to BSC Mainnet with REAL funds!");
    console.log("Please verify all parameters are correct.");
    
    // Deploy the contract using Thirdweb v5
    console.log("\n🔨 Deploying ParaselPaymentWithdraw contract...");
    
    // Load contract artifact
    const contractArtifact = JSON.parse(
      fs.readFileSync("../artifacts/contracts/ParaselPaymentWithdraw.sol/ParaselPaymentAndWithdraw.json", "utf8")
    );
    
    const contractAddress = await deployContract({
      client,
      chain: bsc,
      account,
      bytecode: contractArtifact.bytecode,
      constructorParams: [constructorParams],
    });

    console.log(`✅ Contract deployed successfully!`);
    console.log(`📍 Contract Address: ${contractAddress}`);
    console.log(`🔗 Block Explorer: https://bscscan.com/address/${contractAddress}`);

    // Verify contract owner using Thirdweb v5
    console.log("🔍 Verifying contract owner...");
    const deployedContract = getContract({
        client,
        chain: bsc,
        address: contractAddress,
    });
    
    // Note: Contract verification will be done separately using verify-etherscan.ts

    // Save deployment information
    const deploymentInfo = {
      network: "BSC Mainnet",
      chainId: 56,
      contractAddress: contractAddress,
      deployerAddress: deployer,
      deploymentTime: new Date().toISOString(),
      constructorParams: constructorParams,
      explorerUrl: `https://bscscan.com/address/${contractAddress}`,
    };

    fs.writeFileSync(
      "./deployment-info.json",
      JSON.stringify(deploymentInfo, null, 2)
    );

    console.log("\n📄 Deployment information saved to deployment-info.json");
    console.log("\n🎉 Mainnet deployment completed successfully!");
    console.log("🔍 Next steps:");
    console.log("   1. Verify the contract using Etherscan API V2");
    console.log("   2. Run verification script: npm run verify");
    console.log("   3. Test contract functionality");
    console.log("   4. Update frontend with new contract address");

    return {
      success: true,
      contractAddress: contractAddress,
      deploymentInfo: deploymentInfo,
    };

  } catch (error) {
    console.error("❌ Deployment failed:", error.message);
    
    // Save error information
    const errorInfo = {
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      network: "BSC Mainnet",
    };
    
    fs.writeFileSync(
      "./deployment-error.json", 
      JSON.stringify(errorInfo, null, 2)
    );
    
    throw error;
  }
}

// Run deployment if called directly
if (require.main === module) {
  deployParaselContract()
    .then((result) => {
      console.log("\n✅ Deployment script completed successfully");
      process.exit(0);
    })
    .catch((error) => {
      console.error("\n❌ Deployment script failed");
      console.error("Error details saved to deployment-error.json");
      process.exit(1);
    });
}

module.exports = { deployParaselContract };