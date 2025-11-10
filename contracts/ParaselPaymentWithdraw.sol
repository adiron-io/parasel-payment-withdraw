// SPDX-License-Identifier: MIT
// Mainnet Parasel Payment and Withdraw Smart Contract
// Managed by Adiron: adiron.io

pragma solidity 0.8.28;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

interface IERC20 {
    function transfer(address recipient, uint256 amount) external returns (bool);
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/**
 * @title ParaselPaymentAndWithdraw
 * @notice Gas-optimized version that preserves all read/write functions and behavior.
 *         Key optimization: use direct multi `transferFrom(payer -> recipient)` in processPayment
 *         to avoid the initial deposit into the contract and one extra token transfer.
 */
contract ParaselPaymentAndWithdraw is ReentrancyGuard, Pausable {
    // Enums
    enum SplitType {
        MARKETING_SALES,
        RESEARCH_DEVELOPMENT,
        OPERATIONS
    }

    enum WithdrawType {
        CASHBACK,
        BONUS_RECRUITMENT,
        BONUS_INCENTIVE_GROWTH,
        BONUS_SALES_VOLUME,
        REWARDS,
        GIFT
    }

    // Structs
    struct AddressAllocation {
        address payoutAddress;
        address marketingSalesAddress;
        address researchDevelopmentAddress;
        address operationsAddress;
        address partnerRewardAddress;
    }

    struct SplitPercentages {
        uint32 payout; // 70% -> 700000 basis points
        uint32 marketingsales; // 10% -> 100000 basis points
        uint32 researchdevelopment; // 10% -> 100000 basis points
        uint32 operations; // 10% -> 100000 basis points
    }

    // State
    AddressAllocation public addresses;
    SplitPercentages public splits;
    IERC20 public immutable bscusdToken;
    IERC20 public immutable adrToken;

    address public owner;
    address public SIGNER;

    mapping(address => bool) public isAdmin;
    // Replay protection mappings
    mapping(bytes32 => bool) private usedPaymentIds;
    mapping(bytes32 => bool) private usedWithdrawIds;

    // Constants
    uint256 private constant BASIS_POINTS = 1000000; // 100% = 1,000,000

    // Events (preserve names and fields)
    event AdminAdded(address indexed admin);
    event AdminRemoved(address indexed admin);
    event SignerUpdated(address indexed oldSigner, address indexed newSigner);

    event PaymentReceived(string paymentId, address indexed user, uint256 amount, uint256 timeStamp);
    event Withdrawn(
        address indexed user,
        string withdrawId,
        uint256 amount,
        WithdrawType withdrawType,
        string withdrawTypeString,
        uint256 timeStamp
    );
    event PaymentSplitUpdated(SplitType splitType, uint256 newPercentage);
    event AddressUpdated(SplitType splitType, address newAddress);

    // Errors
    error InvalidAddress();
    error InvalidPercentage();
    error Unauthorized();
    error TransferFailed();
    error InsufficientBalance();
    error InvalidWithdrawType();
    error InvalidSplitType();
    error InvalidSignature();
    error ReplayDetected();

    // Constructor params
    struct ConstructorParams {
        address bscusdToken;
        address AdironToken;
        address initialSigner;
        AddressAllocation addresses;
    }

    constructor(ConstructorParams memory params) {
        if (params.bscusdToken == address(0) || params.AdironToken == address(0)) {
            revert InvalidAddress();
        }

        bscusdToken = IERC20(params.bscusdToken);
        adrToken = IERC20(params.AdironToken);
        SIGNER = params.initialSigner;
        addresses = params.addresses;
        owner = msg.sender;

        // Initialize default percentages (sum must equal BASIS_POINTS)
        splits = SplitPercentages({
            payout: 700000, // 70%
            marketingsales: 100000, // 10%
            researchdevelopment: 100000, // 10%
            operations: 100000 // 10%
        });

        _validateAddresses();
    }

    // Internal helpers
    function getWithdrawTypeString(WithdrawType withdrawType) internal pure returns (string memory) {
        if (withdrawType == WithdrawType.CASHBACK) return "CASHBACK";
        if (withdrawType == WithdrawType.BONUS_RECRUITMENT) return "BONUS_RECRUITMENT";
        if (withdrawType == WithdrawType.BONUS_INCENTIVE_GROWTH) return "BONUS_INCENTIVE_GROWTH";
        if (withdrawType == WithdrawType.BONUS_SALES_VOLUME) return "BONUS_SALES_VOLUME";
        if (withdrawType == WithdrawType.REWARDS) return "REWARDS";
        if (withdrawType == WithdrawType.GIFT) return "GIFT";
        return "UNKNOWN";
    }

    function _validateAddresses() private view {
        if (
            addresses.payoutAddress == address(0) ||
            addresses.marketingSalesAddress == address(0) ||
            addresses.researchDevelopmentAddress == address(0) ||
            addresses.operationsAddress == address(0) ||
            addresses.partnerRewardAddress == address(0)
        ) {
            revert InvalidAddress();
        }
    }

    // Signature utils
    function splitSignature(bytes memory sig) internal pure returns (uint8, bytes32, bytes32) {
        require(sig.length == 65);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(sig, 32))
            s := mload(add(sig, 64))
            v := byte(0, mload(add(sig, 96)))
        }
        return (v, r, s);
    }

    function recoverSigner(bytes32 _hashedMessage, bytes memory sig) internal pure returns (address) {
        (uint8 v, bytes32 r, bytes32 s) = splitSignature(sig);
        return ecrecover(_hashedMessage, v, r, s);
    }

    // Access control
    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyAdminOrOwner() {
        if (!(isAdmin[msg.sender] || msg.sender == owner)) revert Unauthorized();
        _;
    }

    function addAdmin(address admin) external onlyOwner {
        if (admin == address(0)) revert InvalidAddress();
        isAdmin[admin] = true;
        emit AdminAdded(admin);
    }

    function removeAdmin(address admin) external onlyOwner {
        if (admin == address(0)) revert InvalidAddress();
        isAdmin[admin] = false;
        emit AdminRemoved(admin);
    }

    function updateSigner(address newSigner) external onlyOwner {
        address oldSigner = SIGNER;
        SIGNER = newSigner;
        emit SignerUpdated(oldSigner, newSigner);
    }

    /// @notice Processes a payment and splits it according to configured percentages.
    /// @param amount The amount of BUSD to process.
    /// @param paymentId Off-chain payment identifier.
    /// @param sig Signature from SIGNER authorizing this payment.
    function processPayment(
        uint256 amount,
        string memory paymentId,
        bytes memory sig
    )
        external
        nonReentrant
        whenNotPaused
    {
        // Verify signature (inline to reduce stack pressure)
        if (recoverSigner(keccak256(abi.encodePacked(amount, paymentId, msg.sender, address(this))), sig) != SIGNER) {
            revert InvalidSignature();
        }

        if (amount == 0) revert InvalidPercentage();

        // Replay protection: unique per user+contract+paymentId
        bytes32 pid = keccak256(abi.encodePacked(paymentId, msg.sender, address(this)));
        if (usedPaymentIds[pid]) revert ReplayDetected();
        usedPaymentIds[pid] = true;

        // Prepare memory arrays to avoid excessive stack variables
        address[4] memory dests = [
            addresses.payoutAddress,
            addresses.marketingSalesAddress,
            addresses.researchDevelopmentAddress,
            addresses.operationsAddress
        ];

        uint32[4] memory bps = [
            splits.payout,
            splits.marketingsales,
            splits.researchdevelopment,
            splits.operations
        ];

        for (uint256 i = 0; i < dests.length; ) {
            uint256 amt = (amount * bps[i]) / BASIS_POINTS;
            // direct transferFrom from user to recipient
            if (!bscusdToken.transferFrom(msg.sender, dests[i], amt)) revert TransferFailed();
            unchecked { i++; }
        }

        emit PaymentReceived(paymentId, msg.sender, amount, block.timestamp);
    }

    // Internal withdraw implementation to consolidate transfer logic
    function _withdrawInternal(
        WithdrawType withdrawType,
        uint256 amount,
        address tokenType,
        address recipient
    ) internal {
        if (
            withdrawType == WithdrawType.CASHBACK ||
            withdrawType == WithdrawType.BONUS_RECRUITMENT ||
            withdrawType == WithdrawType.BONUS_INCENTIVE_GROWTH
        ) {
            // From payoutAddress in BUSD
            if (bscusdToken.balanceOf(addresses.payoutAddress) < amount) revert InsufficientBalance();
            if (!bscusdToken.transferFrom(addresses.payoutAddress, recipient, amount)) revert TransferFailed();
        } else if (
            withdrawType == WithdrawType.REWARDS ||
            withdrawType == WithdrawType.GIFT
        ) {
            // From partnerRewardAddress in ADR
            if (adrToken.balanceOf(addresses.partnerRewardAddress) < amount) revert InsufficientBalance();
            if (!adrToken.transferFrom(addresses.partnerRewardAddress, recipient, amount)) revert TransferFailed();
        } else if (withdrawType == WithdrawType.BONUS_SALES_VOLUME) {
            if (tokenType == address(bscusdToken)) {
                // Use transferFrom from operationsAddress (equivalent to othersAddress in V1)
                if (bscusdToken.balanceOf(addresses.operationsAddress) < amount) revert InsufficientBalance();
                if (!bscusdToken.transferFrom(addresses.operationsAddress, recipient, amount)) revert TransferFailed();
            } else if (tokenType == address(adrToken)) {
                // Use transferFrom from partnerRewardAddress
                if (adrToken.balanceOf(addresses.partnerRewardAddress) < amount) revert InsufficientBalance();
                if (!adrToken.transferFrom(addresses.partnerRewardAddress, recipient, amount)) revert TransferFailed();
            } else {
                revert InvalidWithdrawType();
            }
        } else {
            revert InvalidWithdrawType();
        }
    }

    // Withdraw
    function withdraw(
        WithdrawType withdrawType,
        uint256 amount,
        address tokenType, // Pass bscusdToken or adrToken address for BONUS_SALES_VOLUME
        string calldata withdrawId,
        bytes calldata sig
    ) public nonReentrant whenNotPaused {
        // Verify signature
        bytes32 message = keccak256(abi.encodePacked(amount, tokenType, withdrawId, msg.sender, address(this)));
        if (recoverSigner(message, sig) != SIGNER) revert InvalidSignature();

        if (amount == 0) revert InvalidPercentage();

        // Replay protection: unique per user+contract+withdrawId
        bytes32 wid = keccak256(abi.encodePacked(withdrawId, msg.sender, address(this)));
        if (usedWithdrawIds[wid]) revert ReplayDetected();
        usedWithdrawIds[wid] = true;

        _withdrawInternal(withdrawType, amount, tokenType, msg.sender);

        emit Withdrawn(msg.sender, withdrawId, amount, withdrawType, getWithdrawTypeString(withdrawType), block.timestamp);
    }

    // Admin updates
    function updatePaymentSplit(SplitType splitType, uint32 newPercentage) external onlyAdminOrOwner {
        if (newPercentage > BASIS_POINTS) revert InvalidPercentage();
        
        _setSplitPercentage(splitType, newPercentage);
        _validateSplitTotal();
        emit PaymentSplitUpdated(splitType, newPercentage);
    }

    // Admin update without validation (for batch updates)
    function updatePaymentSplitUnsafe(SplitType splitType, uint32 newPercentage) external onlyAdminOrOwner {
        if (newPercentage > BASIS_POINTS) revert InvalidPercentage();
        // Validate splitType is within valid range (0, 1, or 2)
        if (uint8(splitType) > 2) revert InvalidSplitType();
        _setSplitPercentage(splitType, newPercentage);
        emit PaymentSplitUpdated(splitType, newPercentage);
    }

    function _setSplitPercentage(SplitType splitType, uint32 newPercentage) internal {
        if (splitType == SplitType.MARKETING_SALES) {
            splits.marketingsales = newPercentage;
        } else if (splitType == SplitType.RESEARCH_DEVELOPMENT) {
            splits.researchdevelopment = newPercentage;
        } else if (splitType == SplitType.OPERATIONS) {
            splits.operations = newPercentage;
        }
    }

    function updatePayoutPercentage(uint32 newPercentage) external onlyAdminOrOwner {
        if (newPercentage > BASIS_POINTS) revert InvalidPercentage();
        splits.payout = newPercentage;
        _validateSplitTotal();
        emit PaymentSplitUpdated(SplitType.MARKETING_SALES, newPercentage); // Using MARKETING_SALES as placeholder for event
    }

    function _validateSplitTotal() private view {
        uint256 total = uint256(splits.payout) +
            uint256(splits.marketingsales) +
            uint256(splits.researchdevelopment) +
            uint256(splits.operations);
        if (total != BASIS_POINTS) revert InvalidPercentage();
    }

    // Pause control
    function pause() external onlyAdminOrOwner { _pause(); }
    function unpause() external onlyAdminOrOwner { _unpause(); }

    // Recovery and ownership
    function recoverERC20(address token, address to, uint256 amount) external onlyOwner {
        if (token == address(0) || to == address(0)) revert InvalidAddress();
        if (!IERC20(token).transfer(to, amount)) revert TransferFailed();
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidAddress();
        owner = newOwner;
    }

    // Address updates
    function updateAddress(SplitType splitType, address newAddress) external onlyAdminOrOwner {
        if (newAddress == address(0)) revert InvalidAddress();
        
        if (splitType == SplitType.MARKETING_SALES) {
            addresses.marketingSalesAddress = newAddress;
        } else if (splitType == SplitType.RESEARCH_DEVELOPMENT) {
            addresses.researchDevelopmentAddress = newAddress;
        } else if (splitType == SplitType.OPERATIONS) {
            addresses.operationsAddress = newAddress;
        }
        emit AddressUpdated(splitType, newAddress);
    }

    // View helpers
    function getAllWithdrawTypes() public pure returns (string memory) {
        return string(
            abi.encodePacked(
                uint2str(uint8(WithdrawType.CASHBACK)),
                ": CASHBACK, ",
                uint2str(uint8(WithdrawType.BONUS_RECRUITMENT)),
                ": BONUS_RECRUITMENT, ",
                uint2str(uint8(WithdrawType.BONUS_INCENTIVE_GROWTH)),
                ": BONUS_INCENTIVE_GROWTH, ",
                uint2str(uint8(WithdrawType.BONUS_SALES_VOLUME)),
                ": BONUS_SALES_VOLUME, ",
                uint2str(uint8(WithdrawType.REWARDS)),
                ": REWARDS, ",
                uint2str(uint8(WithdrawType.GIFT)),
                ": GIFT"
            )
        );
    }

    function uint2str(uint _i) internal pure returns (string memory) {
        if (_i == 0) { return "0"; }
        uint j = _i; uint len;
        while (j != 0) { len++; j /= 10; }
        bytes memory bstr = new bytes(len);
        uint k = len; j = _i;
        while (j != 0) { bstr[--k] = bytes1(uint8(48 + (j % 10))); j /= 10; }
        return string(bstr);
    }
}