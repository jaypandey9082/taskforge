# Critical Development Gotchas

These are the most important gotchas that cause major bugs and exploits. Every developer building on Monad (or any EVM chain) must understand these. This guide covers both Monad-specific gotchas and EVM-universal gotchas.

---

## Monad-Specific Gotchas

### M1. Gas-Limit Billing

**CRITICAL**: On Monad, you are charged for the **gas_limit** you set, NOT the gas actually consumed. There are no gas refunds for unused gas.

```
Ethereum: Set gas_limit = 100,000. Use 60,000. Pay for 60,000. Get 40,000 refunded.
Monad:    Set gas_limit = 100,000. Use 60,000. Pay for 100,000. No refund.
```

**Impact**:
- Overestimating gas wastes MON
- Wallets and tooling may set gas_limit too high by default
- Keepers/bots must estimate gas tightly for profitability

```solidity
// When designing keeper rewards on Monad:
// Factor in gas_limit cost, not just actual usage
function harvest() external {
    uint256 yield = externalProtocol.claimRewards();
    // Reward must cover gas_limit * gasPrice, not just actual gas
    uint256 callerReward = yield / 100;
    rewardToken.transfer(msg.sender, callerReward);
}
```

### M2. --legacy Flag Required

**CRITICAL**: Monad does not support EIP-1559 (type 2) transactions. Always use `--legacy` with forge and cast.

```bash
# WRONG: Will fail with "transaction type not supported"
forge script script/Deploy.s.sol --rpc-url https://testnet-rpc.monad.xyz --broadcast

# CORRECT: Always include --legacy
forge script script/Deploy.s.sol --rpc-url https://testnet-rpc.monad.xyz --broadcast --legacy
```

### M3. Reserve Balance (EIP-7702)

**CRITICAL**: Monad implements a Reserve Balance mechanism. Accounts delegated via EIP-7702 cannot reduce their balance below 10 MON.

```
If an EOA has EIP-7702 delegation active:
- Account balance must stay >= 10 MON after any transaction
- Transactions that would reduce balance below 10 MON are rejected
- This prevents delegated accounts from being drained
```

### M4. Cold Access Repricing

Monad reprices cold storage and account access:

```
Cold account access:  10,100 gas (vs 2,600 on Ethereum)
Cold storage access:   8,100 gas (vs 2,100 on Ethereum)
```

This means contracts that access many cold storage slots or accounts in a single transaction will cost more gas on Monad. Design accordingly.

### M5. No Global Mempool

Monad does not have a global mempool. Transactions are forwarded directly to the current block leader. This affects:
- MEV strategies (no public mempool to monitor)
- Transaction ordering assumptions
- Bot architecture (must connect directly to leader)

### M6. EVM Version and Solidity Version

Always configure for Monad:
```toml
# foundry.toml
[profile.default]
solc_version = "0.8.28"
evm_version = "prague"
```

Using the wrong EVM version or old Solidity versions may produce bytecode incompatible with Monad.

### M7. Deploy with forge script, Not forge create

Always use `forge script` for deployments on Monad. `forge create` does not support the `--legacy` flag properly and can cause issues.

```bash
# WRONG
forge create src/MyContract.sol:MyContract --rpc-url https://testnet-rpc.monad.xyz

# CORRECT
forge script script/Deploy.s.sol --rpc-url https://testnet-rpc.monad.xyz --broadcast --legacy
```

### M8. Contract Size Limit: 128KB

Monad supports contracts up to 128KB (compared to Ethereum's 24.5KB). While this is more generous, you should still be aware of contract size and split logic into libraries or proxy patterns when appropriate.

### M9. No EIP-1559 Fee Market

Do not use `block.basefee` or rely on EIP-1559 fee mechanics in your contracts. Monad uses legacy transaction pricing.

```solidity
// BAD: Will not work as expected on Monad
uint256 fee = block.basefee;

// BAD: EIP-1559 assumptions
// tx.gasprice works but returns legacy gas price
```

---

## EVM-Universal Gotchas

### 1. Token Decimals Vary

**CRITICAL**: Not all tokens have 18 decimals!

```
USDC, USDT: 6 decimals    -> 1 USDC = 1,000,000
WBTC:       8 decimals    -> 1 WBTC = 100,000,000
DAI:        18 decimals   -> 1 DAI = 1,000,000,000,000,000,000
Most tokens: 18 decimals  -> 1 TOKEN = 1e18
```

> **Verified**: USDC, USDT, WBTC, DAI decimals confirmed via block explorers (Feb 2026)

### The Bug
```solidity
// BAD: Assumes 18 decimals
uint256 oneToken = 1e18;
token.transfer(user, oneToken); // Transfers 1 trillion USDC!

// GOOD: Check decimals
uint256 oneToken = 10 ** token.decimals();
token.transfer(user, oneToken);
```

### Real Impact
- Protocols have lost millions by assuming 18 decimals
- Always call `token.decimals()` before calculations

---

### 2. Native Token is Measured in Wei

**CRITICAL**: 1 MON = 10^18 wei (same denomination as ETH on Ethereum)

```solidity
// BAD: Sends 1 wei (almost nothing)
payable(user).transfer(1);

// GOOD: Use ether keyword or explicit conversion
payable(user).transfer(1 ether);  // 1 MON on Monad
payable(user).transfer(1e18);
```

### Common Mistake
```solidity
// Sending "100 MON" but actually 100 wei
function tip() external payable {
    require(msg.value >= 100, "Min 100"); // This is 100 wei!
}

// Correct
function tip() external payable {
    require(msg.value >= 0.1 ether, "Min 0.1 MON");
}
```

---

### 3. ERC-20 Approve Pattern Required

**CRITICAL**: Contracts cannot pull tokens without approval!

```
Two-step process:
1. User calls token.approve(spender, amount)
2. Spender calls token.transferFrom(user, ..., amount)
```

### Never Use Infinite Approvals
```solidity
// DANGEROUS: Allows draining all tokens
token.approve(spender, type(uint256).max);

// SAFE: Approve exact amount needed
token.approve(spender, exactAmount);
```

### Approval Race Condition
```solidity
// If changing approval from 100 to 50:
// Attacker can: spend 100, wait for tx, spend 50 more

// Safe pattern: Reset to 0 first
token.approve(spender, 0);
token.approve(spender, newAmount);
```

---

### 4. Solidity Has No Floating Point

**CRITICAL**: No decimals, no floats, only integers!

```solidity
// BAD: This is 0, not 0.05
uint256 fivePercent = 5 / 100;

// GOOD: Use basis points (1 bp = 0.01%)
uint256 fivePercentBps = 500; // 5% = 500 basis points
uint256 fee = (amount * fivePercentBps) / 10000;

// GOOD: Multiply before divide
uint256 fee = (amount * 5) / 100;
```

### Precision Loss
```solidity
// BAD: Loses precision
uint256 result = a / b * c;

// GOOD: Multiply first
uint256 result = (a * c) / b;
```

---

### 5. Nothing is Automatic

**CRITICAL**: Smart contracts cannot execute themselves!

```
No cron jobs, no timers, no automatic triggers.
Someone must call the function and pay gas.
```

See the full guide: `automation-and-incentives.md`

### Who Calls Your Function?
```solidity
// This won't run automatically at deadline!
function checkDeadline() external {
    if (block.timestamp >= deadline) {
        // Execute...
    }
}
```

### Design Incentives
```solidity
// Give callers a reason to call
function liquidate(address user) external {
    // Liquidator gets bonus collateral
    uint256 bonus = collateral * 5 / 100;
    collateral.transfer(msg.sender, debt + bonus);
}

// Or rely on natural interest
function claimRewards() external {
    // Users want their rewards
    uint256 reward = calculateReward(msg.sender);
    rewardToken.transfer(msg.sender, reward);
}
```

---

### 6. Reentrancy Attacks

**CRITICAL**: External calls can call back into your contract!

```solidity
// VULNERABLE
function withdraw() external {
    uint256 balance = balances[msg.sender];
    (bool success, ) = msg.sender.call{value: balance}("");
    require(success);
    balances[msg.sender] = 0; // Too late! Attacker already re-entered
}

// SAFE: Checks-Effects-Interactions
function withdraw() external {
    uint256 balance = balances[msg.sender];
    balances[msg.sender] = 0; // Effect BEFORE interaction
    (bool success, ) = msg.sender.call{value: balance}("");
    require(success);
}
```

### Use ReentrancyGuard
```solidity
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Safe is ReentrancyGuard {
    function withdraw() external nonReentrant {
        // Protected from reentrancy
    }
}
```

Note: Monad's parallel execution does not change reentrancy behavior. The same sequential execution semantics apply within a single transaction. Always use CEI pattern + ReentrancyGuard.

---

### 7. Never Use DEX Spot Prices as Oracles

**CRITICAL**: Flash loans can manipulate spot prices instantly!

```solidity
// VULNERABLE: Can be manipulated with flash loan
function getPrice() internal view returns (uint256) {
    return dex.getSpotPrice(); // Manipulable!
}

// SAFE: Use Chainlink or Pyth
function getPrice() internal view returns (uint256) {
    (, int256 price, , uint256 updatedAt, ) = priceFeed.latestRoundData();
    require(block.timestamp - updatedAt < 3600, "Stale");
    require(price > 0, "Invalid");
    return uint256(price);
}
```

### Attack Pattern
```
1. Flash loan large amount
2. Swap on DEX -> crash price
3. Borrow against "cheap" collateral
4. Swap back -> restore price
5. Repay flash loan, keep profit
```

On Monad, both Chainlink and Pyth oracles are available for price feeds.

---

### 8. Vault Inflation Attack (First Depositor)

**CRITICAL**: First depositor can manipulate share price!

```solidity
// ATTACK:
// 1. Deposit 1 wei -> get 1 share
// 2. Donate 10000 tokens directly (not through deposit)
// 3. Share price = 10001 / 1 = 10001 per share
// 4. Victim deposits 9999 -> gets 0 shares (rounded down)
// 5. Attacker redeems 1 share -> gets all 20000 tokens
```

### Mitigations
```solidity
// Option 1: Virtual offset
function convertToShares(uint256 assets) public view returns (uint256) {
    return assets.mulDiv(totalSupply() + 1e3, totalAssets() + 1);
}

// Option 2: Dead shares
constructor() {
    _mint(address(0), 1000); // Burn initial shares
}

// Option 3: Minimum deposit
function deposit(uint256 assets) external {
    require(assets >= MIN_DEPOSIT, "Too small");
}
```

---

### 9. Access Control Missing

**CRITICAL**: Anyone can call unprotected functions!

```solidity
// VULNERABLE: Anyone can withdraw
function withdrawAll() external {
    payable(msg.sender).transfer(address(this).balance);
}

// SAFE: Owner only
function withdrawAll() external onlyOwner {
    payable(owner).transfer(address(this).balance);
}
```

### Common Mistakes
- Forgetting `onlyOwner` on admin functions
- Using `tx.origin` instead of `msg.sender`
- Not checking caller in callbacks

---

### 10. Integer Overflow (Pre-0.8)

**NOTE**: Solidity 0.8+ has built-in overflow checks, but watch for `unchecked` blocks!

```solidity
// Pre-0.8 VULNERABLE
uint8 x = 255;
x += 1; // x = 0 (overflow!)

// 0.8+ SAFE (reverts)
uint8 x = 255;
x += 1; // Reverts!

// 0.8+ DANGEROUS if using unchecked
unchecked {
    uint8 x = 255;
    x += 1; // x = 0 again!
}
```

---

### 11. Unchecked Return Values

**CRITICAL**: Some tokens don't return bool on transfer!

```solidity
// VULNERABLE: USDT doesn't return bool
bool success = token.transfer(to, amount); // Might not compile or return false

// SAFE: Use SafeERC20
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
using SafeERC20 for IERC20;

token.safeTransfer(to, amount); // Handles non-standard tokens
```

---

### 12. Timestamp Dependence

**CRITICAL**: Block proposers can influence timestamps slightly!

```solidity
// VULNERABLE for precise timing
require(block.timestamp == exactTime); // Proposer can manipulate

// SAFE for approximate timing (hours/days)
require(block.timestamp >= deadline); // OK for deadlines
```

### Don't Use For
- Randomness
- Precise scheduling
- High-value time-sensitive operations

### OK For
- Lockup periods (days/weeks)
- General deadlines
- Time-weighted averages

---

## Quick Reference Checklist

### EVM-Universal
- [ ] Check token decimals before calculations
- [ ] Handle native token in wei (use `1 ether` syntax)
- [ ] Approve exact amounts, never infinite
- [ ] Multiply before divide for precision
- [ ] Design incentives for function callers
- [ ] Use CEI pattern + ReentrancyGuard
- [ ] Use Chainlink/Pyth, not DEX spot prices
- [ ] Protect vaults from inflation attacks
- [ ] Add access control to admin functions
- [ ] Use SafeERC20 for token transfers
- [ ] Don't rely on precise timestamps

### Monad-Specific
- [ ] Set `evm_version = "prague"` in foundry.toml
- [ ] Use Solidity 0.8.28+
- [ ] Always use `--legacy` flag with forge/cast
- [ ] Use `forge script`, not `forge create`
- [ ] Estimate gas tightly (you pay for gas_limit)
- [ ] No `block.basefee` usage (no EIP-1559)
- [ ] Account for cold access repricing in gas estimates
- [ ] Be aware of Reserve Balance for EIP-7702 delegated EOAs
- [ ] Use hardware wallet for mainnet (`--ledger` / `--trezor`)
