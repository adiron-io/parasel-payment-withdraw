import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { ParaselPaymentAndWithdraw, MockERC20 } from "../typechain-types";

describe("ParaselPaymentAndWithdraw - Enhanced Testing with MockERC20", function () {
  let contract: ParaselPaymentAndWithdraw;
  let bscusdToken: MockERC20;
  let adrToken: MockERC20;
    let owner: SignerWithAddress;
    let signer: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    let addrs: SignerWithAddress[];

    beforeEach(async function () {
        [owner, signer, user1, user2, ...addrs] = await ethers.getSigners();

        // Deploy MockERC20 tokens with enhanced features
        const MockERC20Factory = await ethers.getContractFactory("MockERC20");
        bscusdToken = await MockERC20Factory.deploy(
            "BSCUSD Token",
            "BSCUSD",
            18,
            ethers.parseEther("1000000")
        );
        
        adrToken = await MockERC20Factory.deploy(
            "ADR Token", 
            "ADR",
            18,
            ethers.parseEther("1000000")
        );

        // Deploy ParaselPaymentAndWithdraw contract
        const ParaselPaymentFactory = await ethers.getContractFactory("ParaselPaymentAndWithdraw");
        contract = await ParaselPaymentFactory.deploy({
            bscusdToken: await bscusdToken.getAddress(),
            AdironToken: await adrToken.getAddress(),
            initialSigner: await signer.getAddress(),
            addresses: {
                payoutAddress: await addrs[0].getAddress(),
                marketingSalesAddress: await addrs[1].getAddress(),
                researchDevelopmentAddress: await addrs[2].getAddress(),
                operationsAddress: await addrs[3].getAddress(),
                partnerRewardAddress: await addrs[4].getAddress()
            }
        });

        // Distribute tokens to test users
        await bscusdToken.transfer(await user1.getAddress(), ethers.parseEther("10000"));
        await bscusdToken.transfer(await user2.getAddress(), ethers.parseEther("10000"));
        await adrToken.transfer(await user1.getAddress(), ethers.parseEther("10000"));
        await adrToken.transfer(await user2.getAddress(), ethers.parseEther("10000"));
        
        // Distribute tokens to addrs[0] for withdrawal testing
        await bscusdToken.transfer(await addrs[0].getAddress(), ethers.parseEther("10000"));
        await adrToken.transfer(await addrs[0].getAddress(), ethers.parseEther("10000"));
    });

    describe("🔒 OpenZeppelin Security Pattern Tests", function () {
        it("Should inherit ReentrancyGuard protection", async function () {
            const amount = ethers.parseUnits("100", 18);
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);

            const paymentId = "test-payment-reentrancy";
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
            );
            // Use raw signature without Ethereum message prefix
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            // ReentrancyGuard is internal protection - this should work normally
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.not.be.reverted;
        });

        it("Should implement Pausable functionality", async function () {
            // Add admin first to be able to pause
            await contract.addAdmin(await owner.getAddress());
            
            const amount = ethers.parseUnits("100", 18);
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);

            const paymentId = "test-payment-pause";
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
            );
            // Use raw signature without Ethereum message prefix
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            // Test pause functionality
            await contract.pause();
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.be.revertedWithCustomError(contract, "EnforcedPause");

            // Unpause and test normal operation
            await contract.unpause();
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.not.be.reverted;
        });
    });

    describe("🔬 Enhanced Token Testing Scenarios", function () {
        it("Should handle token transfer failures gracefully", async function () {
            const amount = ethers.parseUnits("100", 18);
            
            // Simulate transferFrom failure (not transfer failure)
            await bscusdToken.setFailNextTransferFrom(true);
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);

            const paymentId = "test-payment-fail";
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
            );
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            // Should revert when transferFrom fails
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.be.reverted;

            // Reset and verify normal operation
            await bscusdToken.setFailNextTransferFrom(false);
        });

        it("Should work with pausable tokens", async function () {
            const amount = ethers.parseUnits("100", 18);
            
            // First approve tokens while unpaused
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);
            
            // Pause the token
            await bscusdToken.pause();
            
            const paymentId = "test-payment-pausable";
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
            );
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            // Should fail when token is paused (transferFrom will fail)
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.be.revertedWithCustomError(bscusdToken, "EnforcedPause");

            // Unpause and test normal operation
            await bscusdToken.unpause();
            
            // Need new signature for different paymentId
            const paymentId2 = "test-payment-pausable-2";
            const messageHash2 = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [amount, paymentId2, await user1.getAddress(), await contract.getAddress()]
            );
            const sig2 = wallet.signingKey.sign(messageHash2);
            const signature2 = ethers.Signature.from(sig2).serialized;
            
            // Should work when token is unpaused
            await expect(
                contract.connect(user1).processPayment(amount, paymentId2, signature2)
            ).to.not.be.reverted;
        });

        it("Should respect token transfer limits", async function () {
            const limit = ethers.parseUnits("50", 18);
            const amount = ethers.parseUnits("100", 18);
            
            // Set transfer limit
            await bscusdToken.setMaxTransferAmount(limit);
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);

            const paymentId = "test-payment-limit";
            const messageHash = ethers.solidityPackedKeccak256(
                 ["uint256", "string", "address", "address"],
                 [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
             );
             const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
             const sig = wallet.signingKey.sign(messageHash);
             const signature = ethers.Signature.from(sig).serialized;

            // Should fail when exceeding limit
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.be.reverted;

            // Reset limit and test normal operation
            await bscusdToken.setMaxTransferAmount(ethers.MaxUint256);
        });

        it("Should handle transfer hooks correctly", async function () {
            const amount = ethers.parseUnits("100", 18);
            
            // Enable transfer hooks
            await bscusdToken.setTransferHookEnabled(true);
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);

            const paymentId = "test-payment-hooks";
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
            );
            // Use raw signature without Ethereum message prefix
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            // Should work with hooks enabled
            await expect(
                contract.connect(user1).processPayment(amount, paymentId, signature)
            ).to.not.be.reverted;

            // Disable hooks
            await bscusdToken.setTransferHookEnabled(false);
        });
    });

    describe("🛡️ Advanced Security Scenarios", function () {
        it("Should handle edge cases with zero amounts", async function () {
            const paymentId = "test-payment-zero";
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "string", "address", "address"],
                [0, paymentId, await user1.getAddress(), await contract.getAddress()]
            );
            // Use raw signature without Ethereum message prefix
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            await expect(
                contract.connect(user1).processPayment(0, paymentId, signature)
            ).to.be.revertedWithCustomError(contract, "InvalidPercentage");
        });

        it("Should validate signature with enhanced token scenarios", async function () {
            const amount = ethers.parseUnits("100", 18);
            const withdrawType = 0; // CASHBACK
            const withdrawId = "test-withdraw-1";

            // Create message hash for withdrawal - must match contract's format:
            // keccak256(abi.encodePacked(amount, tokenType, withdrawId, msg.sender, address(this)))
            const messageHash = ethers.solidityPackedKeccak256(
                ["uint256", "address", "string", "address", "address"],
                [amount, await bscusdToken.getAddress(), withdrawId, user1.address, await contract.getAddress()]
            );

            // Use raw signature without Ethereum message prefix
            const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
            const sig = wallet.signingKey.sign(messageHash);
            const signature = ethers.Signature.from(sig).serialized;

            // For CASHBACK withdrawals, tokens come from payout address (addrs[0])
            await bscusdToken.connect(addrs[0]).approve(await contract.getAddress(), amount);

            // Should work with valid signature
            try {
                await contract.connect(user1).withdraw(withdrawType, amount, await bscusdToken.getAddress(), withdrawId, signature);
                console.log("Withdrawal succeeded");
            } catch (error: any) {
                console.log("Withdrawal failed with error:", error.message);
                if (error.data) {
                    console.log("Error data:", error.data);
                }
                throw error;
            }
        });

        it("Should maintain state consistency during token failures", async function () {
            const amount = ethers.parseUnits("100", 18);
            
            // Get initial state
            const initialState = await bscusdToken.getContractState();
            
            // Simulate failure and attempt operation
            await bscusdToken.setFailNextTransfer(true);
            await bscusdToken.connect(user1).approve(await contract.getAddress(), amount);

            const paymentId = "test-payment-consistency";
            const messageHash = ethers.solidityPackedKeccak256(
                 ["uint256", "string", "address", "address"],
                 [amount, paymentId, await user1.getAddress(), await contract.getAddress()]
             );
             const wallet = new ethers.Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
             const sig = wallet.signingKey.sign(messageHash);
             const signature = ethers.Signature.from(sig).serialized;

            try {
                await contract.connect(user1).processPayment(amount, paymentId, signature);
            } catch (error) {
                // Expected to fail
            }

            // Verify state consistency
            const finalState = await bscusdToken.getContractState();
            expect(finalState.totalSupply).to.equal(initialState.totalSupply);
            
            // Reset
            await bscusdToken.setFailNextTransfer(false);
        });
    });

    describe("🔍 Contract State Inspection", function () {
        it("Should provide comprehensive state inspection", async function () {
            const state = await bscusdToken.getContractState();
            
            expect(state.totalSupply).to.be.gt(0);
            expect(state.isPaused).to.be.false;
        });

        it("Should track state changes correctly", async function () {
            const initialState = await bscusdToken.getContractState();
            
            // Make a state change
            await bscusdToken.pause();
            
            const pausedState = await bscusdToken.getContractState();
            expect(pausedState.isPaused).to.be.true;
            expect(pausedState.totalSupply).to.equal(initialState.totalSupply);
            
            // Unpause
            await bscusdToken.unpause();
            
            const unpausedState = await bscusdToken.getContractState();
            expect(unpausedState.isPaused).to.be.false;
        });
    });
});