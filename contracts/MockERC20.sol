// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockERC20
 * @dev Enhanced Mock ERC20 token for comprehensive testing purposes
 * @notice Includes advanced features for testing edge cases and security scenarios
 */
contract MockERC20 is ERC20, Pausable, Ownable {
    uint8 private _decimals;
    
    // Testing features
    bool public transferHookEnabled;
    bool public failNextTransfer;
    bool public failNextTransferFrom;
    uint256 public transferDelay;
    uint256 public maxTransferAmount;
    
    // Events for testing
    event TransferHookTriggered(address from, address to, uint256 amount);
    event TransferFailed(address from, address to, uint256 amount, string reason);
    event MaxTransferAmountUpdated(uint256 newAmount);
    
    // Errors
    error TransferAmountExceedsLimit(uint256 amount, uint256 limit);
    error TransferTemporarilyDisabled();
    error InsufficientAllowance(uint256 requested, uint256 available);

    constructor(
        string memory name,
        string memory symbol,
        uint8 decimals_,
        uint256 initialSupply
    ) ERC20(name, symbol) Ownable(msg.sender) {
        _decimals = decimals_;
        _mint(msg.sender, initialSupply);
        maxTransferAmount = type(uint256).max; // No limit by default
    }

    function decimals() public view virtual override returns (uint8) {
        return _decimals;
    }

    // Enhanced minting with pause check
    function mint(address to, uint256 amount) external onlyOwner whenNotPaused {
        _mint(to, amount);
    }

    // Enhanced burning with pause check
    function burn(address from, uint256 amount) external onlyOwner whenNotPaused {
        _burn(from, amount);
    }

    // Batch minting for testing multiple addresses
    function batchMint(address[] calldata recipients, uint256[] calldata amounts) external onlyOwner whenNotPaused {
        require(recipients.length == amounts.length, "Arrays length mismatch");
        
        for (uint256 i = 0; i < recipients.length; i++) {
            _mint(recipients[i], amounts[i]);
        }
    }

    // Testing utility: Set transfer failure for next transaction
    function setFailNextTransfer(bool fail) external onlyOwner {
        failNextTransfer = fail;
    }

    // Testing utility: Set transferFrom failure for next transaction
    function setFailNextTransferFrom(bool fail) external onlyOwner {
        failNextTransferFrom = fail;
    }

    // Testing utility: Enable/disable transfer hooks
    function setTransferHookEnabled(bool enabled) external onlyOwner {
        transferHookEnabled = enabled;
    }

    // Testing utility: Set transfer delay (for testing time-sensitive operations)
    function setTransferDelay(uint256 delay) external onlyOwner {
        transferDelay = delay;
    }

    // Testing utility: Set maximum transfer amount
    function setMaxTransferAmount(uint256 amount) external onlyOwner {
        maxTransferAmount = amount;
        emit MaxTransferAmountUpdated(amount);
    }

    // Pause/unpause functionality for testing
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // Override transfer with testing features
    function transfer(address to, uint256 amount) public virtual override whenNotPaused returns (bool) {
        address owner = _msgSender();
        
        // Check for intentional failure
        if (failNextTransfer) {
            failNextTransfer = false;
            emit TransferFailed(owner, to, amount, "Intentional test failure");
            revert TransferTemporarilyDisabled();
        }

        // Check transfer amount limit
        if (amount > maxTransferAmount) {
            revert TransferAmountExceedsLimit(amount, maxTransferAmount);
        }

        // Transfer hook for testing
        if (transferHookEnabled) {
            emit TransferHookTriggered(owner, to, amount);
        }

        // Simulate transfer delay if set
        if (transferDelay > 0) {
            // In a real scenario, this would be a time check
            // For testing, we just emit an event
            emit TransferHookTriggered(owner, to, amount);
        }

        return super.transfer(to, amount);
    }

    // Override transferFrom with testing features
    function transferFrom(address from, address to, uint256 amount) public virtual override whenNotPaused returns (bool) {
        // Check for intentional failure
        if (failNextTransferFrom) {
            failNextTransferFrom = false;
            emit TransferFailed(from, to, amount, "Intentional transferFrom test failure");
            revert TransferTemporarilyDisabled();
        }

        // Check transfer amount limit
        if (amount > maxTransferAmount) {
            revert TransferAmountExceedsLimit(amount, maxTransferAmount);
        }

        // Transfer hook for testing
        if (transferHookEnabled) {
            emit TransferHookTriggered(from, to, amount);
        }

        return super.transferFrom(from, to, amount);
    }

    // Testing utility: Force transfer without checks (for edge case testing)
    function forceTransfer(address from, address to, uint256 amount) external onlyOwner {
        _transfer(from, to, amount);
    }

    // Testing utility: Get current allowance
    function getAllowance(address owner, address spender) external view returns (uint256) {
        return allowance(owner, spender);
    }

    // Testing utility: Approve with event for testing
    function approveWithEvent(address spender, uint256 amount) external returns (bool) {
        bool result = approve(spender, amount);
        if (result) {
            emit TransferHookTriggered(_msgSender(), spender, amount);
        }
        return result;
    }

    // Testing utility: Simulate low-level call failure
    function simulateCallFailure() external pure {
        revert("Simulated call failure for testing");
    }

    // Testing utility: Return contract state for debugging
    function getContractState() external view returns (
        bool isPaused,
        bool hookEnabled,
        bool nextTransferFails,
        bool nextTransferFromFails,
        uint256 delay,
        uint256 maxAmount,
        uint256 totalSupply
    ) {
        return (
            super.paused(),
            transferHookEnabled,
            failNextTransfer,
            failNextTransferFrom,
            transferDelay,
            maxTransferAmount,
            super.totalSupply()
        );
    }

    // Testing utility: Batch transfer for stress testing
    function batchTransfer(address[] calldata recipients, uint256[] calldata amounts) external whenNotPaused {
        require(recipients.length == amounts.length, "Arrays length mismatch");
        
        for (uint256 i = 0; i < recipients.length; i++) {
            transfer(recipients[i], amounts[i]);
        }
    }

    // Emergency function to reset all testing flags
    function resetTestingFlags() external onlyOwner {
        failNextTransfer = false;
        failNextTransferFrom = false;
        transferHookEnabled = false;
        transferDelay = 0;
        maxTransferAmount = type(uint256).max;
    }
}