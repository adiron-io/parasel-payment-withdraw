import { run } from "hardhat";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

// Load environment variables from mainnet.env
dotenv.config({ path: path.join(__dirname, "mainnet.env") });

interface DeploymentInfo {
  contractAddress: string;
  constructorParams?: any; // Struct used in deployment
  constructorArgs?: any[]; // Fallback if array was saved
  network: string;
  chainId: number;
  deploymentTime: string;
  deployer: string;
  transactionHash: string;
}

async function verifyContractOnEtherscan() {
  console.log("🔍 BSC Mainnet Contract Verification with Etherscan API V2");
  console.log("=" .repeat(65));

  try {
    // Check if Etherscan API key is configured
    if (!process.env.ETHERSCAN_API_KEY) {
      throw new Error(
        "ETHERSCAN_API_KEY not found in mainnet.env. Please add your Etherscan API V2 key."
      );
    }

    // Load deployment information
    const deploymentInfoPath = path.join(__dirname, "deployment-info.json");
    if (!fs.existsSync(deploymentInfoPath)) {
      throw new Error(
        "deployment-info.json not found. Please deploy the contract first using 'npm run deploy'."
      );
    }

    const deploymentInfo: DeploymentInfo = JSON.parse(
      fs.readFileSync(deploymentInfoPath, "utf8")
    );

    const { contractAddress } = deploymentInfo;

    // Normalize constructor arguments: prefer struct under constructorParams
    const constructorArguments = Array.isArray(deploymentInfo.constructorArgs)
      ? deploymentInfo.constructorArgs
      : deploymentInfo.constructorParams
      ? [deploymentInfo.constructorParams]
      : [];

    console.log(`📍 Contract Address: ${contractAddress}`);
    console.log(`🔗 Block Explorer: https://bscscan.com/address/${contractAddress}`);
    console.log(`🌐 Network: BSC Mainnet (Chain ID: 56)`);
    console.log(`🔑 Using Etherscan API V2 (supports 50+ EVM chains)`);
    console.log("");

    // Ensure Hardhat uses the BSC network when running programmatically
    process.env.HARDHAT_NETWORK = "bsc";

    // Verify the contract using Hardhat's verify task
    console.log("🚀 Starting verification process...");
    
    await run("verify:verify", {
      address: contractAddress,
      constructorArguments,
    });

    console.log("");
    console.log("✅ Contract verification completed successfully!");
    console.log(`📋 View verified contract: https://bscscan.com/address/${contractAddress}#code`);
    
    // Save verification status
    const verificationInfo = {
      ...deploymentInfo,
      verificationTime: new Date().toISOString(),
      verificationStatus: "verified",
      verificationMethod: "Etherscan API V2",
      explorerUrl: `https://bscscan.com/address/${contractAddress}#code`,
    };

    const verificationInfoPath = path.join(__dirname, "verification-info.json");
    fs.writeFileSync(
      verificationInfoPath,
      JSON.stringify(verificationInfo, null, 2)
    );

    console.log(`💾 Verification info saved to: ${verificationInfoPath}`);

  } catch (error: any) {
    console.error("");
    console.error("❌ Contract verification failed:");
    console.error(error.message);
    
    if (error.message.includes("Already Verified")) {
      console.log("");
      console.log("ℹ️  Contract is already verified on block explorer.");
      console.log("   This is not an error - verification was previously completed.");
    } else if (error.message.includes("API key")) {
      console.log("");
      console.log("💡 Troubleshooting:");
      console.log("   1. Ensure ETHERSCAN_API_KEY is set in mainnet.env");
      console.log("   2. Get your API key from: https://etherscan.io/apis");
      console.log("   3. Etherscan API V2 key works for BSC, Ethereum, Polygon, etc.");
    } else if (error.message.includes("deployment-info.json")) {
      console.log("");
      console.log("💡 Troubleshooting:");
      console.log("   1. Deploy the contract first: npm run deploy");
      console.log("   2. Ensure deployment-info.json exists in mainnet-deployment/");
    }
    
    process.exit(1);
  }
}

// Run verification if this script is executed directly
if (require.main === module) {
  verifyContractOnEtherscan()
    .then(() => {
      console.log("");
      console.log("🎉 Verification process completed!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 Unexpected error:", error);
      process.exit(1);
    });
}

export { verifyContractOnEtherscan };