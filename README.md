# Parasel Payment & Withdraw Smart Contract

This repository contains the on-chain payment splitting and reward distribution contract used by Parasel, with security hardening and gas optimizations.

## Contract Deployment & Verification

- Contract source: `contracts/ParaselPaymentWithdraw.sol`
- Contract name: `ParaselPaymentAndWithdraw`
- **Compiler version**: `0.8.28`
- EVM version: `paris`
- Optimization: enabled, runs `200`
- License: `MIT`

Verification (BSC Mainnet via Hardhat Etherscan V2):

```shell
# Example (adjust address/args path to your deployment)
npx hardhat verify --network bsc \
  0xYourDeployedContractAddress \
  --constructor-args mainnet-deployment/constructor-args.js
```

## Network and Addresses
- Network: `BNB Smart Chain (BSC) Mainnet`
- Chain ID: `56`
- Block Explorer: `https://bscscan.com/`
- Contract Address: `0x4B0F6BBA63C9f6A1deAcbCAd855931372ccF96E0`
- Explorer link: https://bscscan.com/address/0x4B0F6BBA63C9f6A1deAcbCAd855931372ccF96E0

---

## What This Contract Does

- Splits incoming BSCUSD payments from a payer directly to four project wallets using configured basis-point percentages.
- Supports secure, signed withdrawals for multiple reward types (cashback, recruitment bonus, incentive growth, sales-volume bonus, rewards, gift).
- Uses an allowlist/signature model (`SIGNER`) plus replay protection to prevent unauthorized or duplicate operations.
- Implements `nonReentrant` guards and `Pausable` controls for operational safety.

## Key Concepts

- Tokens
- `bscusdToken` (BSCUSD on BSC): ERC-20 used for payments and certain withdrawals.
  - `adrToken` (ADR on BSC): ERC-20 used for reward withdrawals.
- Split Percentages (basis points out of 1,000,000)
  - `payout`: 700000 (70%)
  - `marketingsales`: 100000 (10%)
  - `researchdevelopment`: 100000 (10%)
  - `operations`: 100000 (10%)
- Addresses
  - `payoutAddress`
  - `marketingSalesAddress`
  - `researchDevelopmentAddress`
  - `operationsAddress`
  - `partnerRewardAddress`

## Payment Flow: `processPayment`

- Input: `amount` (BSCUSD), `paymentId` (string), `sig` (from `SIGNER`).
- Signature check: `keccak256(abi.encodePacked(amount, paymentId, msg.sender, address(this)))` must recover `SIGNER`.
- Replay protection: per `(paymentId, user, contract)`; duplicates revert.
- Transfers: the contract calls `bscusdToken.transferFrom(msg.sender, dest, share)` for each of the four destination addresses.
- Requirement: the payer must `approve` the contract to spend `amount` of BSCUSD before calling.
- Event: `PaymentReceived(paymentId, user, amount, timeStamp)`.

## Withdraw Flow: `withdraw`

- Input: `withdrawType`, `amount`, `tokenType`, `withdrawId`, `sig`.
- Signature check: `keccak256(abi.encodePacked(amount, tokenType, withdrawId, msg.sender, address(this)))` must recover `SIGNER`.
- Replay protection: per `(withdrawId, user, contract)`; duplicates revert.
- Internals by type (sources and tokens):
  - `CASHBACK`, `BONUS_RECRUITMENT`, `BONUS_INCENTIVE_GROWTH`:
    - Token: BSCUSD (`bscusdToken`).
    - Source wallet: `payoutAddress`.
  - `REWARDS`, `GIFT`:
    - Token: ADR (`adrToken`).
    - Source wallet: `partnerRewardAddress`.
  - `BONUS_SALES_VOLUME`:
    - If `tokenType == address(bscusdToken)`: BSCUSD from `operationsAddress`.
    - If `tokenType == address(adrToken)`: ADR from `partnerRewardAddress`.

- Operational requirements for withdrawals:
  - Each source wallet must `approve` the contract to spend the relevant token:
    - `payoutAddress` → BSCUSD allowance.
    - `operationsAddress` → BSCUSD allowance (for sales-volume bonus in BSCUSD).
    - `partnerRewardAddress` → ADR allowance (rewards/gift/sales-volume bonus in ADR).
  - Each source wallet must hold sufficient balances; insufficient balances revert.
- Event: `Withdrawn(user, withdrawId, amount, withdrawType, withdrawTypeString, timeStamp)`.

### About `BONUS_SALES_VOLUME`

`BONUS_SALES_VOLUME` is a flexible withdrawal type that allows granting a sales-volume bonus in either BSCUSD or ADR, chosen by the `tokenType` parameter at call time:

- BSCUSD path: from `operationsAddress` via `transferFrom`.
- ADR path: from `partnerRewardAddress` via `transferFrom`.

This design supports operational flexibility without additional functions.

## Admin & Owner Controls

- Access control
  - `owner` and accounts in `isAdmin` can perform administrative updates.
  - `addAdmin(admin)` / `removeAdmin(admin)` by `owner`.
  - `updateSigner(newSigner)` by `owner`.
- Split management
  - `updatePaymentSplit(splitType, newPercentage)` validates total equals 1,000,000 basis points.
  - `updatePaymentSplitUnsafe(splitType, newPercentage)` skips total validation (for batch operations) but validates splitType range.
  - `updatePayoutPercentage(newPercentage)` updates `payout` and validates total.
- Address updates
  - `updateAddress(splitType, newAddress)` updates marketing/research/operations addresses.
- Safety controls
  - `pause()` / `unpause()` using OpenZeppelin `Pausable`.
  - `recoverERC20(token, to, amount)` by `owner` for safety recovery.
  - `transferOwnership(newOwner)` by `owner`.

## Security Features

- Signed operations with a designated off-chain `SIGNER`.
- Replay protection via `usedPaymentIds` and `usedWithdrawIds`.
- `nonReentrant` guards for payment and withdraw flows.
- `Pausable` to halt operations in emergencies.
- Strict input checks and custom errors for predictable behavior.

## Events

- `AdminAdded(admin)` / `AdminRemoved(admin)`
- `SignerUpdated(oldSigner, newSigner)`
- `PaymentReceived(paymentId, user, amount, timeStamp)`
- `Withdrawn(user, withdrawId, amount, withdrawType, withdrawTypeString, timeStamp)`
- `PaymentSplitUpdated(splitType, newPercentage)`
- `AddressUpdated(splitType, newAddress)`

## Errors

- `InvalidAddress()`
- `InvalidPercentage()`
- `Unauthorized()`
- `TransferFailed()`
- `InsufficientBalance()`
- `InvalidWithdrawType()`
- `InvalidSplitType()`
- `InvalidSignature()`
- `ReplayDetected()`

## Constructor Parameters

The contract uses a struct for parameters:

```
struct ConstructorParams {
  address bscusdToken;
  address AdironToken;
  address initialSigner;
  AddressAllocation addresses;
}
```

JSON example (see `mainnet-deployment/constructor-params.json`):

```json
{
  "bscusdToken": "0x...BSCUSD",
  "AdironToken": "0x...ADR",
  "initialSigner": "0x...SIGNER",
  "addresses": {
    "payoutAddress": "0x...",
    "marketingSalesAddress": "0x...",
    "researchDevelopmentAddress": "0x...",
    "operationsAddress": "0x...",
    "partnerRewardAddress": "0x..."
  }
}
```

## Usage Examples

Using ethers.js within Hardhat:

```ts
import { ethers } from "hardhat";

const contract = await ethers.getContractAt(
  "ParaselPaymentAndWithdraw",
  "0xYourDeployedContractAddress"
);

// Process a BSCUSD payment (payer must approve BSCUSD allowance to the contract)
const amount = ethers.parseUnits("100", 18);
const paymentId = "ORDER-12345";
const sig = "0xSignatureFromSigner"; // over keccak256(amount, paymentId, sender, contract)
await contract.processPayment(amount, paymentId, sig);

// Withdraw a sales-volume bonus in BSCUSD (operationsAddress must approve BSCUSD allowance)
const tokenTypeBSCUSD = "0xAddressOfBSCUSD"; // equals address(bscusdToken)
await contract.withdraw(4 /* BONUS_SALES_VOLUME */, amount, tokenTypeBSCUSD, "WITHDRAW-001", sig);

// Withdraw a reward in ADR (partnerRewardAddress must approve ADR allowance)
const tokenTypeADR = "0xAddressOfADR"; // equals address(adrToken)
await contract.withdraw(5 /* REWARDS */, amount, tokenTypeADR, "WITHDRAW-002", sig);
```

## Operational Checklist

- Before calling `processPayment`:
  - Payer has sufficient BSCUSD.
  - Payer has approved BSCUSD allowance to the contract equal to `amount`.
  - Off-chain `SIGNER` provided a valid signature for `(amount, paymentId, payer, contract)`.
- Before calling `withdraw`:
  - The relevant source wallet has sufficient token balance.
  - The relevant source wallet has approved token allowance to the contract.
  - Off-chain `SIGNER` provided a valid signature for `(amount, tokenType, withdrawId, user, contract)`.

## Notes

- Chain: BSC Mainnet.
- Compiler: `0.8.28`; EVM: `paris`.
- License: `MIT`.
- The contract handles ERC-20 tokens (BSCUSD, ADR). Native BNB is not used by the contract.
