const { createThirdwebClient, getContract } = require("thirdweb");
const { privateKeyToAccount } = require("thirdweb/wallets");
const { bsc } = require("thirdweb/chains");
const { readContract } = require("thirdweb");
const fs = require("fs");
require("dotenv").config({ path: "./mainnet.env" });

async function verifyDeployment() {
  console.log("🔍 Starting BSC Mainnet Contract Verification");
  console.log("=" .repeat(60));

  try {
    // Load deployment info
    if (!fs.existsSync("./deployment-info.json")) {
      throw new Error("deployment-info.json not found. Please deploy the contract first.");
    }

    const deploymentInfo = JSON.parse(fs.readFileSync("./deployment-info.json", "utf8"));
    const contractAddress = deploymentInfo.contractAddress;

    console.log(`📍 Verifying contract at: ${contractAddress}`);
    console.log(`🔗 Block Explorer: https://bscscan.com/address/${contractAddress}`);

    // Initialize Thirdweb client
    const client = createThirdwebClient({
      clientId: process.env.THIRDWEB_CLIENT_ID,
    });

    // Get contract instance
    const contract = getContract({
      client,
      chain: bsc,
      address: contractAddress,
    });

    // Verification results object
    const verificationResults = {
      contractAddress: contractAddress,
      network: "BSC Mainnet",
      chainId: 56,
      verificationTime: new Date().toISOString(),
      tests: {},
      summary: {
        passed: 0,
        failed: 0,
        total: 0,
      },
    };

    console.log("\n🧪 Running verification tests...\n");

    // Test 1: Check contract owner
    console.log("1️⃣ Verifying contract owner...");
    try {
      const owner = await readContract({
        contract,
        method: "owner",
        params: []
      });
      const expectedOwner = deploymentInfo.deployerAddress;
      const ownerMatch = owner.toLowerCase() === expectedOwner.toLowerCase();
      
      verificationResults.tests.owner = {
        expected: expectedOwner,
        actual: owner,
        passed: ownerMatch,
      };

      if (ownerMatch) {
        console.log(`✅ Owner correct: ${owner}`);
      } else {
        console.log(`❌ Owner mismatch. Expected: ${expectedOwner}, Got: ${owner}`);
      }
    } catch (error) {
      console.log(`❌ Failed to verify owner: ${error.message}`);
      verificationResults.tests.owner = { passed: false, error: error.message };
    }

    // Test 2: Check token addresses
    console.log("\n2️⃣ Verifying token addresses...");
    try {
      const bscusdToken = await readContract({
        contract,
        method: "bscusdToken",
        params: []
      });
      const adrToken = await readContract({
        contract,
        method: "adrToken",
        params: []
      });
      
      const bscusdMatch = bscusdToken.toLowerCase() === process.env.BSCUSD_TOKEN_ADDRESS.toLowerCase();
      const adrMatch = adrToken.toLowerCase() === process.env.ADIRON_TOKEN_ADDRESS.toLowerCase();
      
      verificationResults.tests.tokens = {
        bscusd: {
          expected: process.env.BSCUSD_TOKEN_ADDRESS,
          actual: bscusdToken,
          passed: bscusdMatch,
        },
        adr: {
          expected: process.env.ADIRON_TOKEN_ADDRESS,
          actual: adrToken,
          passed: adrMatch,
        },
      };

      if (bscusdMatch) {
        console.log(`✅ BSCUSD Token correct: ${bscusdToken}`);
      } else {
        console.log(`❌ BSCUSD Token mismatch. Expected: ${process.env.BSCUSD_TOKEN_ADDRESS}, Got: ${bscusdToken}`);
      }

      if (adrMatch) {
        console.log(`✅ ADR Token correct: ${adrToken}`);
      } else {
        console.log(`❌ ADR Token mismatch. Expected: ${process.env.ADIRON_TOKEN_ADDRESS}, Got: ${adrToken}`);
      }
    } catch (error) {
      console.log(`❌ Failed to verify tokens: ${error.message}`);
      verificationResults.tests.tokens = { passed: false, error: error.message };
    }

    // Test 3: Check signer
    console.log("\n3️⃣ Verifying signer address...");
    try {
      const signer = await contract.call("SIGNER");
      const signerMatch = signer.toLowerCase() === process.env.INITIAL_SIGNER_ADDRESS.toLowerCase();
      
      verificationResults.tests.signer = {
        expected: process.env.INITIAL_SIGNER_ADDRESS,
        actual: signer,
        passed: signerMatch,
      };

      if (signerMatch) {
        console.log(`✅ Signer correct: ${signer}`);
      } else {
        console.log(`❌ Signer mismatch. Expected: ${process.env.INITIAL_SIGNER_ADDRESS}, Got: ${signer}`);
      }
    } catch (error) {
      console.log(`❌ Failed to verify signer: ${error.message}`);
      verificationResults.tests.signer = { passed: false, error: error.message };
    }

    // Test 4: Check allocation addresses
    console.log("\n4️⃣ Verifying allocation addresses...");
    try {
      const addresses = await contract.call("addresses");
      
      const expectedAddresses = {
        payoutAddress: process.env.PAYOUT_ADDRESS,
        marketingSalesAddress: process.env.MARKETING_SALES_ADDRESS,
        researchDevelopmentAddress: process.env.RESEARCH_DEVELOPMENT_ADDRESS,
        operationsAddress: process.env.OPERATIONS_ADDRESS,
        partnerRewardAddress: process.env.PARTNER_REWARD_ADDRESS,
      };

      verificationResults.tests.addresses = {};

      for (const [key, expectedAddr] of Object.entries(expectedAddresses)) {
        const actualAddr = addresses[key];
        const match = actualAddr.toLowerCase() === expectedAddr.toLowerCase();
        
        verificationResults.tests.addresses[key] = {
          expected: expectedAddr,
          actual: actualAddr,
          passed: match,
        };

        if (match) {
          console.log(`✅ ${key}: ${actualAddr}`);
        } else {
          console.log(`❌ ${key} mismatch. Expected: ${expectedAddr}, Got: ${actualAddr}`);
        }
      }
    } catch (error) {
      console.log(`❌ Failed to verify addresses: ${error.message}`);
      verificationResults.tests.addresses = { passed: false, error: error.message };
    }

    // Test 5: Check split percentages
    console.log("\n5️⃣ Verifying split percentages...");
    try {
      const splits = await contract.call("splits");
      
      const expectedSplits = {
        payout: 700000, // 70%
        marketingsales: 100000, // 10%
        researchdevelopment: 100000, // 10%
        operations: 100000, // 10%
      };
      
      verificationResults.tests.splits = {};
      
      for (const [key, expectedValue] of Object.entries(expectedSplits)) {
        const actualValue = Number(splits[key].toString());
        const passed = actualValue === expectedValue;
        
        verificationResults.tests.splits[key] = {
          expected: expectedValue,
          actual: actualValue,
          passed,
        };
        
        if (passed) {
          console.log(`✅ ${key}: ${actualValue} basis points`);
        } else {
          console.log(`❌ ${key} mismatch. Expected: ${expectedValue}, Got: ${actualValue}`);
        }
      }
    } catch (error) {
      console.log(`❌ Failed to verify splits: ${error.message}`);
      verificationResults.tests.splits = { passed: false, error: error.message };
    }

    // Test 6: Check pause state
    console.log("\n6️⃣ Verifying pause state...");
    try {
      const paused = await contract.call("paused");
      
      verificationResults.tests.paused = {
        expected: false,
        actual: paused,
        passed: !paused,
      };

      if (!paused) {
        console.log(`✅ Contract is not paused: ${paused}`);
      } else {
        console.log(`⚠️  Contract is paused: ${paused}`);
      }
    } catch (error) {
      console.log(`❌ Failed to verify pause state: ${error.message}`);
      verificationResults.tests.paused = { passed: false, error: error.message };
    }

    // Calculate summary
    let passed = 0;
    let total = 0;

    function countResults(obj) {
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === "object" && value !== null) {
          if (value.passed !== undefined) {
            total++;
            if (value.passed) passed++;
          } else {
            countResults(value);
          }
        }
      }
    }

    countResults(verificationResults.tests);
    
    verificationResults.summary = {
      passed,
      failed: total - passed,
      total,
      successRate: total > 0 ? ((passed / total) * 100).toFixed(2) + "%" : "0%",
    };

    // Display summary
    console.log("\n" + "=" .repeat(60));
    console.log("📊 VERIFICATION SUMMARY");
    console.log("=" .repeat(60));
    console.log(`✅ Passed: ${verificationResults.summary.passed}`);
    console.log(`❌ Failed: ${verificationResults.summary.failed}`);
    console.log(`📈 Success Rate: ${verificationResults.summary.successRate}`);
    console.log(`🔗 Block Explorer: https://bscscan.com/address/${contractAddress}`);

    // Save results
    fs.writeFileSync(
      "./verification-results.json",
      JSON.stringify(verificationResults, null, 2)
    );

    console.log("\n📄 Verification results saved to verification-results.json");

    if (verificationResults.summary.failed === 0) {
      console.log("\n🎉 All verification tests passed! Contract is ready for production.");
    } else {
      console.log("\n⚠️  Some verification tests failed. Please review and fix issues before using in production.");
    }

    return verificationResults;

  } catch (error) {
    console.error("❌ Verification failed:", error.message);
    
    const errorInfo = {
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      network: "BSC Mainnet",
    };
    
    fs.writeFileSync(
      "./verification-error.json",
      JSON.stringify(errorInfo, null, 2)
    );
    
    throw error;
  }
}

// Run verification if called directly
if (require.main === module) {
  verifyDeployment()
    .then((result) => {
      console.log("\n✅ Verification script completed");
      process.exit(result.summary.failed === 0 ? 0 : 1);
    })
    .catch((error) => {
      console.error("\n❌ Verification script failed");
      console.error("Error details saved to verification-error.json");
      process.exit(1);
    });
}

module.exports = { verifyDeployment };