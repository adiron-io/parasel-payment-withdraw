const { ethers } = require("ethers");
const fs = require("fs");
require("dotenv").config({ path: "./mainnet.env" });

function validateConfig() {
  console.log("🔍 BSC Mainnet Configuration Validation");
  console.log("=" .repeat(50));

  const errors = [];
  const warnings = [];
  const validations = [];

  // Determine signing mode
  // - private_key: requires DEPLOYER_PRIVATE_KEY
  // - thirdweb_app: interactive signing via Thirdweb App / CLI (no private key needed)
  const inferredMode = process.env.DEPLOYER_PRIVATE_KEY ? "private_key" : "thirdweb_app";
  const signMode = process.env.DEPLOYMENT_SIGN_METHOD || inferredMode;

  // Required environment variables
  const requiredVarsCommon = [
    "THIRDWEB_CLIENT_ID",
    "THIRDWEB_SECRET_KEY",
    "ETHERSCAN_API_KEY",
    "BSCUSD_TOKEN_ADDRESS",
    "ADIRON_TOKEN_ADDRESS",
    "INITIAL_SIGNER_ADDRESS",
    "PAYOUT_ADDRESS",
    "MARKETING_SALES_ADDRESS",
    "RESEARCH_DEVELOPMENT_ADDRESS",
    "OPERATIONS_ADDRESS",
    "PARTNER_REWARD_ADDRESS",
  ];
  const requiredVars = [...requiredVarsCommon];
  if (signMode === "private_key") {
    requiredVars.push("DEPLOYER_PRIVATE_KEY");
  }

  console.log("1️⃣ Checking required environment variables...\n");
  console.log(`🧾 Signing mode: ${signMode === "thirdweb_app" ? "Thirdweb App (interactive)" : "Private Key"}`);

  // Check if mainnet.env exists
  if (!fs.existsSync("./mainnet.env")) {
    errors.push("mainnet.env file not found. Run 'npm run setup' first.");
    console.log("❌ mainnet.env file missing");
  } else {
    console.log("✅ mainnet.env file found");
  }

  // Validate each required variable
  for (const varName of requiredVars) {
    const value = process.env[varName];

    if (!value) {
      errors.push(`Missing required variable: ${varName}`);
      console.log(`❌ ${varName}: Missing`);
    } else if (value.includes("your_") || value.includes("0x0000000000000000000000000000000000000000")) {
      errors.push(`${varName} contains placeholder value`);
      console.log(`❌ ${varName}: Contains placeholder`);
    } else {
      console.log(`✅ ${varName}: Set`);
      validations.push(`${varName}: OK`);
    }
  }

  console.log("\n2️⃣ Validating address formats...\n");

  // Address validation
  const addressVars = [
    "BSCUSD_TOKEN_ADDRESS",
    "ADIRON_TOKEN_ADDRESS",
    "INITIAL_SIGNER_ADDRESS",
    "PAYOUT_ADDRESS",
    "MARKETING_SALES_ADDRESS",
    "RESEARCH_DEVELOPMENT_ADDRESS",
    "OPERATIONS_ADDRESS",
    "PARTNER_REWARD_ADDRESS"
  ];

  for (const varName of addressVars) {
    const address = process.env[varName];

    if (address && !address.includes("0x0000000000000000000000000000000000000000")) {
      if (ethers.utils.isAddress(address)) {
        console.log(`✅ ${varName}: Valid address format`);
        validations.push(`${varName}: Valid address`);
      } else {
        errors.push(`${varName} is not a valid Ethereum address`);
        console.log(`❌ ${varName}: Invalid address format`);
      }
    }
  }

  console.log("\n3️⃣ Validating private key format...\n");

  // Private key validation
  if (signMode === "private_key") {
    const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
    if (privateKey) {
      if (privateKey.length === 66 && privateKey.startsWith("0x")) {
        console.log("✅ DEPLOYER_PRIVATE_KEY: Valid format");
        validations.push("Private key: Valid format");
      } else if (privateKey.length === 64) {
        warnings.push("Private key should start with '0x'");
        console.log("⚠️  DEPLOYER_PRIVATE_KEY: Missing '0x' prefix");
      } else {
        errors.push("DEPLOYER_PRIVATE_KEY has invalid length");
        console.log("❌ DEPLOYER_PRIVATE_KEY: Invalid length");
      }
    }
  } else {
    console.log("⏭️  Skipped (Thirdweb App signing mode)");
    validations.push("Signing mode: Thirdweb App (no private key required)");
  }

  console.log("\n4️⃣ Validating mainnet-specific settings...\n");

  // Mainnet-specific validations
  const bscusdAddress = process.env.BSCUSD_TOKEN_ADDRESS;
  if (bscusdAddress) {
    // Recognize USDT (Binance-Peg) on BSC as the stablecoin
    const mainnetUSDT = "0x55d398326f99059ff775485246999027b3197955"; // BSCUSD ADDRESS
    if (bscusdAddress.toLowerCase() === mainnetUSDT.toLowerCase()) {
      console.log("✅ BSCUSD_TOKEN_ADDRESS: Recognized USDT (Binance-Peg) on BSC");
      validations.push("Stablecoin address: USDT (Binance-Peg) verified");
    } else {
      warnings.push("BSCUSD_TOKEN_ADDRESS is not USDT (Binance-Peg) on BSC");
      console.log("⚠️  BSCUSD_TOKEN_ADDRESS: Non-USDT stablecoin (verify intent)");
    }
  }

  // Check for duplicate addresses
  console.log("\n5️⃣ Checking for duplicate addresses...\n");

  const allAddresses = addressVars
    .map(varName => process.env[varName])
    .filter(addr => addr && !addr.includes("0x0000000000000000000000000000000000000000"));

  const uniqueAddresses = [...new Set(allAddresses.map(addr => addr.toLowerCase()))];

  if (allAddresses.length !== uniqueAddresses.length) {
    warnings.push("Some addresses are duplicated - this may be intentional");
    console.log("⚠️  Duplicate addresses detected");
  } else {
    console.log("✅ All addresses are unique");
    validations.push("Address uniqueness: OK");
  }

  // API Key validation
  console.log("\n6️⃣ Validating API keys...\n");

  const etherscanKey = process.env.ETHERSCAN_API_KEY;
  if (etherscanKey && etherscanKey.length >= 30) {
    console.log("✅ ETHERSCAN_API_KEY: Appears valid");
    validations.push("Etherscan API key: Valid format");
  } else if (etherscanKey) {
    warnings.push("ETHERSCAN_API_KEY may be too short");
    console.log("⚠️  ETHERSCAN_API_KEY: May be invalid");
  }

  const thirdwebClientId = process.env.THIRDWEB_CLIENT_ID;
  if (thirdwebClientId && thirdwebClientId.length >= 20) {
    console.log("✅ THIRDWEB_CLIENT_ID: Appears valid");
    validations.push("Thirdweb Client ID: Valid format");
  } else if (thirdwebClientId) {
    warnings.push("THIRDWEB_CLIENT_ID may be invalid");
    console.log("⚠️  THIRDWEB_CLIENT_ID: May be invalid");
  }

  // Thirdweb Project ID is recommended for App signing
  const thirdwebProjectId = process.env.THIRDWEB_PROJECT_ID;
  if (signMode === "thirdweb_app") {
    if (thirdwebProjectId && thirdwebProjectId.length >= 20) {
      console.log("✅ THIRDWEB_PROJECT_ID: Appears valid");
      validations.push("Thirdweb Project ID: Present");
    } else {
      warnings.push("THIRDWEB_PROJECT_ID is recommended for Thirdweb App signing");
      console.log("⚠️  THIRDWEB_PROJECT_ID: Recommended for App signing");
    }
  }

  // Display summary
  console.log("\n" + "=" .repeat(50));
  console.log("📊 VALIDATION SUMMARY");
  console.log("=" .repeat(50));

  console.log(`✅ Validations passed: ${validations.length}`);
  console.log(`⚠️  Warnings: ${warnings.length}`);
  console.log(`❌ Errors: ${errors.length}`);

  if (errors.length > 0) {
    console.log("\n🚨 ERRORS (Must fix before deployment):");
    errors.forEach((error, index) => {
      console.log(`   ${index + 1}. ${error}`);
    });
  }

  if (warnings.length > 0) {
    console.log("\n⚠️  WARNINGS (Review recommended):");
    warnings.forEach((warning, index) => {
      console.log(`   ${index + 1}. ${warning}`);
    });
  }

  if (errors.length === 0) {
    console.log("\n🎉 Configuration validation passed!");
    console.log("💡 Next step: npm run check-balance");
  } else {
    console.log("\n❌ Configuration validation failed!");
    console.log("💡 Fix the errors above and run validation again");
  }

  // Save validation results
  const results = {
    timestamp: new Date().toISOString(),
    network: "BSC Mainnet",
    validations: validations,
    warnings: warnings,
    errors: errors,
    passed: errors.length === 0,
  };

  fs.writeFileSync(
    "./config-validation.json",
    JSON.stringify(results, null, 2)
  );

  console.log("\n📄 Validation results saved to config-validation.json");

  return errors.length === 0;
}

// Run validation if called directly
if (require.main === module) {
  const isValid = validateConfig();
  process.exit(isValid ? 0 : 1);
}

module.exports = { validateConfig };
