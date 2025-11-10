const { ethers } = require("hardhat");

async function main() {
    const [deployer] = await ethers.getSigners();
    const balance = await deployer.provider.getBalance(deployer.address);
    
    console.log("Deployer address:", deployer.address);
    console.log("BNB Balance:", ethers.formatEther(balance), "BNB");
    
    const minRequiredBNB = ethers.parseEther("0.01"); // 0.01 BNB minimum
    
    if (balance < minRequiredBNB) {
        console.log("⚠️  WARNING: Low BNB balance. Recommended minimum: 0.01 BNB");
        console.log("Current balance may not be sufficient for deployment gas fees.");
    } else {
        console.log("✅ Sufficient BNB balance for deployment");
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });