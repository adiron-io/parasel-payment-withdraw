import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { ParaselPaymentAndWithdraw, MockERC20 } from "../typechain-types";

describe("ParaselPaymentAndWithdraw", function () {
  let contract: ParaselPaymentAndWithdraw;
  let bscusdToken: MockERC20;
  let adrToken: MockERC20;
  let owner: SignerWithAddress;
  let signer: SignerWithAddress;
  let user: SignerWithAddress;
  let admin: SignerWithAddress;
  let addresses: any;
  let addrs: SignerWithAddress[];

  const BASIS_POINTS = 1000000;
  const INITIAL_SUPPLY = ethers.parseEther("1000000");

  beforeEach(async function () {
    [owner, signer, user, admin, ...addrs] = await ethers.getSigners();

    // Deploy mock tokens
    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    bscusdToken = await MockERC20Factory.deploy("BSCUSD", "BUSD", 18, INITIAL_SUPPLY);
    adrToken = await MockERC20Factory.deploy("Adiron Token", "ADR", 18, INITIAL_SUPPLY);

    // Setup addresses for contract
    addresses = {
      bscusdToken: await bscusdToken.getAddress(),
      AdironToken: await adrToken.getAddress(),
      initialSigner: signer.address,
      addresses: {
        payoutAddress: addrs[0].address,
        marketingSalesAddress: addrs[1].address,
        researchDevelopmentAddress: addrs[2].address,
        operationsAddress: addrs[3].address,
        partnerRewardAddress: addrs[4].address,
      },
    };

    // Deploy contract
    const ContractFactory = await ethers.getContractFactory("ParaselPaymentAndWithdraw");
    contract = await ContractFactory.deploy(addresses) as ParaselPaymentAndWithdraw;

    // Mint tokens to users for testing
    await bscusdToken.mint(user.address, ethers.parseEther("10000"));
    await adrToken.mint(user.address, ethers.parseEther("10000"));
    
    // Mint tokens to contract addresses for withdrawal testing
    await bscusdToken.mint(addrs[0].address, ethers.parseEther("10000"));
    await bscusdToken.mint(addrs[1].address, ethers.parseEther("10000"));
    await bscusdToken.mint(addrs[2].address, ethers.parseEther("10000"));
    await bscusdToken.mint(addrs[3].address, ethers.parseEther("10000"));
    await bscusdToken.mint(addrs[4].address, ethers.parseEther("10000"));
    
    await adrToken.mint(addrs[0].address, ethers.parseEther("10000"));
    await adrToken.mint(addrs[1].address, ethers.parseEther("10000"));
    await adrToken.mint(addrs[2].address, ethers.parseEther("10000"));
    await adrToken.mint(addrs[3].address, ethers.parseEther("10000"));
    await adrToken.mint(addrs[4].address, ethers.parseEther("10000"));

    // Approve contract to spend tokens from addresses for withdrawal functionality
    const contractAddress = await contract.getAddress();
    await bscusdToken.connect(addrs[0]).approve(contractAddress, ethers.parseEther("10000"));
    await bscusdToken.connect(addrs[1]).approve(contractAddress, ethers.parseEther("10000"));
    await bscusdToken.connect(addrs[2]).approve(contractAddress, ethers.parseEther("10000"));
    await bscusdToken.connect(addrs[3]).approve(contractAddress, ethers.parseEther("10000"));
    await bscusdToken.connect(addrs[4]).approve(contractAddress, ethers.parseEther("10000"));
    
    await adrToken.connect(addrs[0]).approve(contractAddress, ethers.parseEther("10000"));
    await adrToken.connect(addrs[1]).approve(contractAddress, ethers.parseEther("10000"));
    await adrToken.connect(addrs[2]).approve(contractAddress, ethers.parseEther("10000"));
    await adrToken.connect(addrs[3]).approve(contractAddress, ethers.parseEther("10000"));
    await adrToken.connect(addrs[4]).approve(contractAddress, ethers.parseEther("10000"));
  });

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      expect(await contract.owner()).to.equal(owner.address);
    });

    it("Should set the correct signer", async function () {
      expect(await contract.SIGNER()).to.equal(signer.address);
    });

    it("Should set the correct token addresses", async function () {
      expect(await contract.bscusdToken()).to.equal(await bscusdToken.getAddress());
      expect(await contract.adrToken()).to.equal(await adrToken.getAddress());
    });

    it("Should initialize with correct split percentages", async function () {
      const splits = await contract.splits();
      expect(splits.payout).to.equal(700000);
      expect(splits.marketingsales).to.equal(100000);
      expect(splits.researchdevelopment).to.equal(100000);
      expect(splits.operations).to.equal(100000);
    });

    it("Should revert if invalid addresses are provided", async function () {
      const invalidAddresses = {
        bscusdToken: ethers.ZeroAddress,
        AdironToken: await adrToken.getAddress(),
        initialSigner: signer.address,
        addresses: {
          payoutAddress: addrs[0].address,
          marketingSalesAddress: addrs[1].address,
          researchDevelopmentAddress: addrs[2].address,
          operationsAddress: addrs[3].address,
          partnerRewardAddress: addrs[4].address,
        },
      };

      const ContractFactory = await ethers.getContractFactory("ParaselPaymentAndWithdraw");
      await expect(ContractFactory.deploy(invalidAddresses))
        .to.be.revertedWithCustomError(contract, "InvalidAddress");
    });
  });

  describe("Admin Management", function () {
    it("Should allow owner to add admin", async function () {
      await contract.connect(owner).addAdmin(admin.address);
      expect(await contract.isAdmin(admin.address)).to.be.true;
    });

    it("Should allow owner to remove admin", async function () {
      await contract.connect(owner).addAdmin(admin.address);
      await contract.connect(owner).removeAdmin(admin.address);
      expect(await contract.isAdmin(admin.address)).to.be.false;
    });

    it("Should revert if non-owner tries to add admin", async function () {
      await expect(contract.connect(user).addAdmin(admin.address))
        .to.be.revertedWithCustomError(contract, "Unauthorized");
    });

    it("Should revert when adding zero address as admin", async function () {
      await expect(contract.connect(owner).addAdmin(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(contract, "InvalidAddress");
    });
  });

  describe("Signer Management", function () {
    it("Should allow owner to update signer", async function () {
      const newSigner = addrs[5];
      await contract.connect(owner).updateSigner(newSigner.address);
      expect(await contract.SIGNER()).to.equal(newSigner.address);
    });

    it("Should revert if non-owner tries to update signer", async function () {
      await expect(contract.connect(user).updateSigner(addrs[5].address))
        .to.be.revertedWithCustomError(contract, "Unauthorized");
    });
  });

  describe("Payment Processing", function () {
    let paymentAmount: bigint;
    let paymentId: string;
    let signature: string;

    beforeEach(async function () {
      paymentAmount = ethers.parseEther("1000");
      paymentId = "test-payment-1";
      
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "string", "address", "address"],
        [paymentAmount, paymentId, user.address, await contract.getAddress()]
      );
      
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      signature = ethers.Signature.from(sig).serialized;
      
      await bscusdToken.connect(user).approve(await contract.getAddress(), paymentAmount);
    });

    it("Should process payment successfully", async function () {
      await expect(contract.connect(user).processPayment(paymentAmount, paymentId, signature))
        .to.not.be.reverted;
    });

    it("Should distribute payments according to split percentages", async function () {
      const initialBalances = {
        payout: await bscusdToken.balanceOf(addrs[0].address),
        marketing: await bscusdToken.balanceOf(addrs[1].address),
        research: await bscusdToken.balanceOf(addrs[2].address),
        operations: await bscusdToken.balanceOf(addrs[3].address),
      };

      await contract.connect(user).processPayment(paymentAmount, paymentId, signature);

      const finalBalances = {
        payout: await bscusdToken.balanceOf(addrs[0].address),
        marketing: await bscusdToken.balanceOf(addrs[1].address),
        research: await bscusdToken.balanceOf(addrs[2].address),
        operations: await bscusdToken.balanceOf(addrs[3].address),
      };

      const expectedPayoutAmount = (paymentAmount * 700000n) / 1000000n;
      const expectedMarketingAmount = (paymentAmount * 100000n) / 1000000n;
      const expectedResearchAmount = (paymentAmount * 100000n) / 1000000n;
      const expectedOperationsAmount = (paymentAmount * 100000n) / 1000000n;

      expect(finalBalances.payout - initialBalances.payout).to.equal(expectedPayoutAmount);
      expect(finalBalances.marketing - initialBalances.marketing).to.equal(expectedMarketingAmount);
      expect(finalBalances.research - initialBalances.research).to.equal(expectedResearchAmount);
      expect(finalBalances.operations - initialBalances.operations).to.equal(expectedOperationsAmount);
    });

    it("Should revert with invalid signature", async function () {
      const invalidSignature = "0x1234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890";
      
      await expect(contract.connect(user).processPayment(paymentAmount, paymentId, invalidSignature))
        .to.be.revertedWithCustomError(contract, "InvalidSignature");
    });

    it("Should revert with zero amount", async function () {
      const zeroAmount = 0n;
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "string", "address", "address"],
        [zeroAmount, paymentId, user.address, await contract.getAddress()]
      );
      
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      const zeroSignature = ethers.Signature.from(sig).serialized;
      
      await expect(contract.connect(user).processPayment(zeroAmount, paymentId, zeroSignature))
        .to.be.revertedWithCustomError(contract, "InvalidPercentage");
    });

    it("Should revert on duplicate paymentId for same user", async function () {
      await contract.connect(user).processPayment(paymentAmount, paymentId, signature);
      
      await bscusdToken.connect(user).approve(await contract.getAddress(), paymentAmount);
      await expect(contract.connect(user).processPayment(paymentAmount, paymentId, signature))
        .to.be.revertedWithCustomError(contract, "ReplayDetected");
    });

    it("Should revert when paused", async function () {
      await contract.connect(owner).addAdmin(admin.address);
      await contract.connect(admin).pause();
      
      await expect(contract.connect(user).processPayment(paymentAmount, paymentId, signature))
        .to.be.revertedWithCustomError(contract, "EnforcedPause");
    });
  });

  describe("Withdrawal Functionality", function () {
    it("Should revert withdrawal with invalid signature", async function () {
      const withdrawAmount = ethers.parseEther("100");
      const withdrawId = "test-withdraw-1";
      const tokenAddress = await bscusdToken.getAddress();
      const invalidSignature = "0x1234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890";
      
      await expect(contract.connect(user).withdraw(0, withdrawAmount, tokenAddress, withdrawId, invalidSignature))
        .to.be.revertedWithCustomError(contract, "InvalidSignature");
    });

    it("Should revert withdrawal with zero amount", async function () {
      const withdrawAmount = 0n;
      const withdrawId = "test-withdraw-zero";
      const tokenAddress = await bscusdToken.getAddress();
      
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "address", "string", "address", "address"],
        [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
      );
      
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      const signature = ethers.Signature.from(sig).serialized;
      
      await expect(contract.connect(user).withdraw(0, withdrawAmount, tokenAddress, withdrawId, signature))
        .to.be.revertedWithCustomError(contract, "InvalidPercentage");
    });

    describe("CASHBACK Withdrawals", function () {
      it("Should process CASHBACK withdrawal successfully", async function () {
        const withdrawAmount = ethers.parseEther("100");
        const withdrawId = "cashback-1";
        const tokenAddress = await bscusdToken.getAddress();
        
        const message = ethers.solidityPackedKeccak256(
          ["uint256", "address", "string", "address", "address"],
          [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
        );
        
        const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
        const sig = wallet.signingKey.sign(message);
        const signature = ethers.Signature.from(sig).serialized;
        
        await bscusdToken.connect(addrs[0]).approve(await contract.getAddress(), withdrawAmount);
        
        await expect(contract.connect(user).withdraw(0, withdrawAmount, tokenAddress, withdrawId, signature))
          .to.not.be.reverted;
      });
    });

    describe("REWARDS Withdrawals", function () {
      it("Should process REWARDS withdrawal successfully", async function () {
        const withdrawAmount = ethers.parseEther("100");
        const withdrawId = "rewards-1";
        const tokenAddress = await adrToken.getAddress();
        
        const message = ethers.solidityPackedKeccak256(
          ["uint256", "address", "string", "address", "address"],
          [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
        );
        
        const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
        const sig = wallet.signingKey.sign(message);
        const signature = ethers.Signature.from(sig).serialized;
        
        await adrToken.connect(addrs[4]).approve(await contract.getAddress(), withdrawAmount);
        
        await expect(contract.connect(user).withdraw(4, withdrawAmount, tokenAddress, withdrawId, signature))
          .to.not.be.reverted;
      });
    });

    describe("BONUS_SALES_VOLUME Withdrawals", function () {
      it("Should process BONUS_SALES_VOLUME withdrawal with BSCUSD", async function () {
        const withdrawAmount = ethers.parseEther("100");
        const withdrawId = "bonus-sales-bscusd-1";
        const tokenAddress = await bscusdToken.getAddress();
        
        const message = ethers.solidityPackedKeccak256(
          ["uint256", "address", "string", "address", "address"],
          [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
        );
        
        const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
        const sig = wallet.signingKey.sign(message);
        const signature = ethers.Signature.from(sig).serialized;
        
        // BSCUSD withdrawals come from operationsAddress (addrs[3])
        await bscusdToken.connect(addrs[3]).approve(await contract.getAddress(), withdrawAmount);
        
        await expect(contract.connect(user).withdraw(3, withdrawAmount, tokenAddress, withdrawId, signature))
          .to.not.be.reverted;
      });

      it("Should process BONUS_SALES_VOLUME withdrawal with ADR", async function () {
        const withdrawAmount = ethers.parseEther("100");
        const withdrawId = "bonus-sales-volume-adr-1";
        const tokenAddress = await adrToken.getAddress();
        
        const message = ethers.solidityPackedKeccak256(
          ["uint256", "address", "string", "address", "address"],
          [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
        );
        
        const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
        const sig = wallet.signingKey.sign(message);
        const signature = ethers.Signature.from(sig).serialized;
        
        await adrToken.connect(addrs[4]).approve(await contract.getAddress(), withdrawAmount);
        
        await expect(contract.connect(user).withdraw(3, withdrawAmount, tokenAddress, withdrawId, signature))
          .to.not.be.reverted;
      });
    });
  });

  describe("Payment Split Management", function () {
    beforeEach(async function () {
      await contract.connect(owner).addAdmin(admin.address);
    });

    it("Should allow admin to update payment split", async function () {
      // Current percentages: payout=700000, marketingsales=100000, researchdevelopment=100000, operations=100000
      // Total = 1000000 (100%)
      
      // Update operations to 50000 (5%) using unsafe method to avoid validation
      await contract.connect(admin).updatePaymentSplitUnsafe(2, 50000); // SplitType.OPERATIONS = 2
      
      // Now update payout to 750000 (75%) - new total will be 750000+100000+100000+50000 = 1000000
      const newPercentage = 750000; // 75%
      await contract.connect(admin).updatePayoutPercentage(newPercentage);
      
      const splits = await contract.splits();
      expect(splits.payout).to.equal(newPercentage);
      expect(splits.operations).to.equal(50000);
    });

    it("Should revert if total percentage exceeds 100%", async function () {
      const invalidPercentage = 950000; // 95% - would make total > 100%
      
      await expect(contract.connect(admin).updatePaymentSplit(0, invalidPercentage))
        .to.be.revertedWithCustomError(contract, "InvalidPercentage");
    });

    it("Should revert if non-admin tries to update split", async function () {
      await expect(contract.connect(user).updatePaymentSplit(0, 500000))
        .to.be.revertedWithCustomError(contract, "Unauthorized");
    });
  });

  describe("Payment Split Management — Branches", function () {
    beforeEach(async function () {
      await contract.connect(owner).addAdmin(admin.address);
    });

    it("Should update MARKETING_SALES split", async function () {
      const newPercentage = 150000; // 15%
      // Use unsafe updates to avoid validation during intermediate states
      await contract.connect(admin).updatePaymentSplitUnsafe(0, newPercentage);
      await contract.connect(admin).updatePayoutPercentage(650000); // Reduce payout to 65%
      
      const splits = await contract.splits();
      expect(splits.marketingsales).to.equal(newPercentage);
    });

    it("Should update RESEARCH_DEVELOPMENT split", async function () {
      const newPercentage = 120000; // 12%
      // Use unsafe updates to avoid validation during intermediate states
      await contract.connect(admin).updatePaymentSplitUnsafe(1, newPercentage);
      await contract.connect(admin).updatePayoutPercentage(680000); // Reduce payout to 68%
      
      const splits = await contract.splits();
      expect(splits.researchdevelopment).to.equal(newPercentage);
    });

    it("Should update OPERATIONS split", async function () {
      const newPercentage = 150000; // 15%
      // Use unsafe updates to avoid validation during intermediate states
      await contract.connect(admin).updatePaymentSplitUnsafe(2, newPercentage);
      await contract.connect(admin).updatePayoutPercentage(650000); // Reduce payout to 65%
      
      const splits = await contract.splits();
      expect(splits.operations).to.equal(newPercentage);
    });
  });

  describe("Address Management", function () {
    beforeEach(async function () {
      await contract.connect(owner).addAdmin(admin.address);
    });

    it("Should allow admin to update addresses", async function () {
      const newAddress = addrs[10].address;
      await contract.connect(admin).updateAddress(0, newAddress);
      
      const addresses = await contract.addresses();
      expect(addresses.marketingSalesAddress).to.equal(newAddress);
    });

    it("Should revert if non-admin tries to update address", async function () {
      await expect(contract.connect(user).updateAddress(0, addrs[9].address))
        .to.be.revertedWithCustomError(contract, "Unauthorized");
    });

    it("Should revert on zero address", async function () {
      await expect(contract.connect(admin).updateAddress(0, ethers.ZeroAddress))
        .to.be.revertedWithCustomError(contract, "InvalidAddress");
    });

    it("Should update MARKETING_SALES address", async function () {
      const newAddress = addrs[11].address;
      await contract.connect(admin).updateAddress(0, newAddress);
      
      const addresses = await contract.addresses();
      expect(addresses.marketingSalesAddress).to.equal(newAddress);
    });

    it("Should update RESEARCH_DEVELOPMENT address", async function () {
      const newAddress = addrs[12].address;
      await contract.connect(admin).updateAddress(1, newAddress);
      
      const addresses = await contract.addresses();
      expect(addresses.researchDevelopmentAddress).to.equal(newAddress);
    });

    it("Should update OPERATIONS address", async function () {
      const newAddress = addrs[13].address;
      await contract.connect(admin).updateAddress(2, newAddress);
      
      const addresses = await contract.addresses();
      expect(addresses.operationsAddress).to.equal(newAddress);
    });
  });

  describe("Pause/Unpause Functionality", function () {
    beforeEach(async function () {
      await contract.connect(owner).addAdmin(admin.address);
    });

    it("Should allow admin to pause contract", async function () {
      await contract.connect(admin).pause();
      expect(await contract.paused()).to.be.true;
    });

    it("Should allow admin to unpause contract", async function () {
      await contract.connect(admin).pause();
      await contract.connect(admin).unpause();
      expect(await contract.paused()).to.be.false;
    });

    it("Should revert if non-admin tries to pause", async function () {
      await expect(contract.connect(user).pause())
        .to.be.revertedWithCustomError(contract, "Unauthorized");
    });
  });

  describe("Emergency Functions", function () {
    it("Should allow owner to recover ERC20 tokens", async function () {
      const recoveryAmount = ethers.parseEther("1000");
      await bscusdToken.mint(await contract.getAddress(), recoveryAmount);
      
      const initialBalance = await bscusdToken.balanceOf(owner.address);
      await contract.connect(owner).recoverERC20(await bscusdToken.getAddress(), owner.address, recoveryAmount);
      const finalBalance = await bscusdToken.balanceOf(owner.address);
      
      expect(finalBalance - initialBalance).to.equal(recoveryAmount);
    });

    it("Should allow owner to transfer ownership", async function () {
      const newOwner = addrs[5];
      await contract.connect(owner).transferOwnership(newOwner.address);
      expect(await contract.owner()).to.equal(newOwner.address);
    });

    it("Should revert transferOwnership with zero address", async function () {
      await expect(contract.connect(owner).transferOwnership(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(contract, "InvalidAddress");
    });
  });

  describe("Utility Functions", function () {
    it("Should return all withdraw types", async function () {
      const withdrawTypes = await contract.getAllWithdrawTypes();
      // The function returns a formatted string, not an array
      expect(withdrawTypes).to.be.a("string");
      expect(withdrawTypes).to.include("CASHBACK");
      expect(withdrawTypes).to.include("BONUS_RECRUITMENT");
      expect(withdrawTypes).to.include("BONUS_INCENTIVE_GROWTH");
      expect(withdrawTypes).to.include("BONUS_SALES_VOLUME");
      expect(withdrawTypes).to.include("REWARDS");
      expect(withdrawTypes).to.include("GIFT");
    });
  });

  describe("Additional Withdrawal Types", function () {
    it("Should process BONUS_RECRUITMENT withdrawal successfully", async function () {
      const withdrawAmount = ethers.parseEther("50");
      const withdrawId = "bonus-recruitment-1";
      const tokenAddress = await bscusdToken.getAddress();
      
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "address", "string", "address", "address"],
        [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
      );
      
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      const signature = ethers.Signature.from(sig).serialized;
      
      await expect(contract.connect(user).withdraw(1, withdrawAmount, tokenAddress, withdrawId, signature))
        .to.not.be.reverted;
    });

    it("Should process BONUS_INCENTIVE_GROWTH withdrawal successfully", async function () {
      const withdrawAmount = ethers.parseEther("75");
      const withdrawId = "bonus-incentive-1";
      const tokenAddress = await bscusdToken.getAddress();
      
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "address", "string", "address", "address"],
        [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
      );
      
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      const signature = ethers.Signature.from(sig).serialized;
      
      await expect(contract.connect(user).withdraw(2, withdrawAmount, tokenAddress, withdrawId, signature))
        .to.not.be.reverted;
    });

    it("Should process GIFT withdrawal successfully", async function () {
      const withdrawAmount = ethers.parseEther("25");
      const withdrawId = "gift-1";
      const tokenAddress = await bscusdToken.getAddress();
      
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "address", "string", "address", "address"],
        [withdrawAmount, tokenAddress, withdrawId, user.address, await contract.getAddress()]
      );
      
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      const signature = ethers.Signature.from(sig).serialized;
      
      await expect(contract.connect(user).withdraw(5, withdrawAmount, tokenAddress, withdrawId, signature))
        .to.not.be.reverted;
    });
  });

  describe("Performance Benchmark Tests", function () {
    it("Should benchmark payment processing performance", async function () {
      const iterations = 3;
      const paymentAmount = ethers.parseEther("100");
      const gasUsages: bigint[] = [];
      
      await bscusdToken.connect(user).approve(await contract.getAddress(), paymentAmount * BigInt(iterations));
      
      for (let i = 0; i < iterations; i++) {
        const paymentId = `benchmark-${i}-${Date.now()}`;
        const message = ethers.solidityPackedKeccak256(
          ["uint256", "string", "address", "address"],
          [paymentAmount, paymentId, user.address, await contract.getAddress()]
        );
        const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
        const sig = wallet.signingKey.sign(message);
        const signature = ethers.Signature.from(sig).serialized;
        
        const tx = await contract.connect(user).processPayment(paymentAmount, paymentId, signature);
        const receipt = await tx.wait();
        
        gasUsages.push(receipt!.gasUsed);
      }
      
      const avgGasUsage = gasUsages.reduce((sum, gas) => sum + gas, 0n) / BigInt(gasUsages.length);
      
      expect(avgGasUsage).to.be.lessThan(300000n);
      
      console.log(`\n📊 Payment Processing Benchmarks:`);
      console.log(`   Average Gas Usage: ${avgGasUsage.toString()}`);
    });

    it("Should demonstrate v2 efficiency", async function () {
      const paymentAmount = ethers.parseEther("1000");
      const paymentId = `efficiency-test-${Date.now()}`;
      
      const message = ethers.solidityPackedKeccak256(
        ["uint256", "string", "address", "address"],
        [paymentAmount, paymentId, user.address, await contract.getAddress()]
      );
      const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
      const sig = wallet.signingKey.sign(message);
      const signature = ethers.Signature.from(sig).serialized;
      
      await bscusdToken.connect(user).approve(await contract.getAddress(), paymentAmount);
      
      const tx = await contract.connect(user).processPayment(paymentAmount, paymentId, signature);
      const receipt = await tx.wait();
      const v2GasUsage = receipt!.gasUsed;
      
      console.log(`\n📊 V2 Efficiency:`);
      console.log(`   V2 Gas Usage: ${v2GasUsage.toString()}`);
      
      expect(v2GasUsage).to.be.lessThan(300000n);
    });
  });
});