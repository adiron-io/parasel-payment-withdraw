const { createThirdwebClient } = require("thirdweb");
const { privateKeyToAccount } = require("thirdweb/wallets");
const { bsc } = require("thirdweb/chains");
const { ethers } = require("ethers");
require("dotenv").config({ path: "./mainnet.env" });

async function checkBalance() {
  console.log("💰 BSC Mainnet Balance Check");
  console.log("=" .repeat(40));

  try {
    // Initialize Thirdweb client
    const client = createThirdwebClient({
      clientId: process.env.THIRDWEB_CLIENT_ID,
    });

    // Create account from private key
    const account = privateKeyToAccount({
      client,
      privateKey: process.env.DEPLOYER_PRIVATE_KEY,
    });

    const deployer = account.address;
    
    // Check balance using ethers provider
    const provider = new ethers.providers.JsonRpcProvider("https://bsc-dataseed.binance.org/");
    const balance = await provider.getBalance(deployer);
    
    console.log(`📝 Deployer Address: ${deployer}`);
    console.log(`💎 Balance: ${ethers.utils.formatEther(balance)} BNB`);

    // Check if balance is sufficient for mainnet deployment
    const minBalance = ethers.utils.parseEther("0.5"); // 0.5 BNB minimum for mainnet
    const recommendedBalance = ethers.utils.parseEther("1.0"); // 1.0 BNB recommended for mainnet

    if (balance.lt(minBalance)) {
      console.log("🚨 CRITICAL: Insufficient balance for mainnet deployment!");
      console.log("   Minimum required: 0.5 BNB");
      console.log("   Current balance: " + ethers.utils.formatEther(balance) + " BNB");
      console.log("   ⚠️  MAINNET DEPLOYMENT REQUIRES REAL BNB!");
      console.log("   Please fund your wallet before proceeding.");
      return false;
    } else if (balance.lt(recommendedBalance)) {
      console.log("⚠️  WARNING: Low balance for mainnet deployment");
      console.log("   Current: " + ethers.utils.formatEther(balance) + " BNB");
      console.log("   Recommended: 1.0 BNB for mainnet safety");
      console.log("   You may proceed but consider adding more funds");
      console.log("   Gas prices on mainnet can be unpredictable");
      return true;
    } else {
      console.log("✅ Balance is sufficient for mainnet deployment");
      console.log("   Current: " + ethers.utils.formatEther(balance) + " BNB");
      console.log("   Status: Ready for deployment");
      return true;
    }

  } catch (error) {
    console.error("❌ Failed to check balance:", error.message);
    
    if (error.message.includes("private key")) {
      console.error("💡 Make sure DEPLOYER_PRIVATE_KEY is set in mainnet.env");
    } else if (error.message.includes("client")) {
      console.error("💡 Make sure Thirdweb credentials are set in mainnet.env");
    }
    
    return false;
  }
}

// Additional mainnet safety warnings
function displayMainnetWarnings() {
  console.log("\n" + "⚠️ ".repeat(20));
  console.log("🚨 MAINNET DEPLOYMENT SAFETY WARNINGS 🚨");
  console.log("⚠️ ".repeat(20));
  console.log("1. This will use REAL BNB for gas fees");
  console.log("2. Contract deployment is IRREVERSIBLE");
  console.log("3. Ensure all addresses are CORRECT");
  console.log("4. Test thoroughly on testnet first");
  console.log("5. Have emergency procedures ready");
  console.log("6. Monitor gas prices before deployment");
  console.log("7. Keep private keys SECURE");
  console.log("8. Verify contract after deployment");
  console.log("⚠️ ".repeat(20));
}

// Run balance check if called directly
if (require.main === module) {
  displayMainnetWarnings();
  
  checkBalance()
    .then((sufficient) => {
      if (sufficient) {
        console.log("\n✅ Balance check passed - Ready for mainnet deployment");
        console.log("💡 Next step: npm run validate-config");
      } else {
        console.log("\n❌ Balance check failed - Please fund wallet");
        console.log("💡 Add BNB to your wallet and try again");
      }
    })
    .catch((error) => {
      console.error("\n❌ Balance check error:", error.message);
      process.exit(1);
    });
}

module.exports = { checkBalance };