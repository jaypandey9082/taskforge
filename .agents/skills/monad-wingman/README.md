# Monad Wingman

A comprehensive Monad blockchain development skill for AI coding agents. Provides security warnings, DeFi protocol guidance, Monad-specific gotchas, and the critical knowledge that prevents costly mistakes.

## Installation

### For Cursor Users

**Important:** Open your project in Cursor **first**, then run the install command.

```bash
# 1. Open your project folder in Cursor
# 2. Then run in the terminal:
npx skills add monad-wingman
```

> **Why this order?** Cursor indexes skills when the project opens. Installing before Cursor is open may not be detected until you reload.

### For Other Agents (Claude Code, Codex, etc.)

```bash
npx skills add monad-wingman
```

## What It Does

This skill enhances AI agents with deep knowledge of:

- **Smart Contract Challenges** — 12 hands-on learning modules
- **Foundry + Scaffold-Monad Tooling** — Dual workflow for contract-focused and full-stack dApps
- **DeFi Protocol Integration** — Uniswap V3, Euler, Morpho, Kuru, Fastlane patterns on Monad
- **Monad Architecture** — Parallel execution, gas-limit billing, Reserve Balance, cold access repricing
- **Security Best Practices** — Critical gotchas (universal + Monad-specific) and historical hacks

## The Most Important Concept

**NOTHING IS AUTOMATIC ON-CHAIN.**

Smart contracts cannot execute themselves. For any function that "needs to happen":

1. Make it callable by **ANYONE**
2. Give callers a **REASON** (profit, reward)
3. Make the incentive **SUFFICIENT**

**Always ask: "Who calls this function? Why would they pay gas?"**

## Critical Gotchas

1. **Token Decimals** — USDC has 6 decimals, not 18!
2. **Approve Pattern** — Required for ERC-20 token transfers
3. **Reentrancy** — Use CEI pattern + ReentrancyGuard
4. **Oracle Security** — Never use DEX spot prices
5. **No Floats** — Use basis points (500 = 5%)
6. **Gas-Limit Billing (Monad)** — You pay for gas_limit, not usage!
7. **Reserve Balance (Monad)** — 10 MON minimum for EIP-7702 delegated EOAs
8. **--legacy Flag (Monad)** — Required for all forge/cast operations

## Monad Configuration

| Network | Chain ID | RPC |
|---------|----------|-----|
| Mainnet | 143 | https://rpc.monad.xyz |
| Testnet | 10143 | https://testnet-rpc.monad.xyz |

- **Native token**: MON (18 decimals)
- **EVM version**: prague
- **Solidity**: 0.8.28 recommended
- **Max contract size**: 128KB

## Trigger Phrases

The skill activates when you mention:
- "build a dApp on Monad"
- "create smart contract"
- "help with Solidity"
- "deploy to Monad"
- Any Monad/DeFi development task

## Scripts

### Initialize Project
```bash
bash scripts/init-project.sh my-dapp
```

### Check for Gotchas
```bash
bash scripts/check-gotchas.sh ./contracts
```

## Resources

- [Monad Documentation](https://docs.monad.xyz)
- [Monad LLM Docs](https://docs.monad.xyz/llms.txt)
- [Scaffold-Monad Foundry](https://github.com/monad-developers/scaffold-monad-foundry)
- [MonadVision Explorer](https://monadvision.com)
- [Monadscan Explorer](https://monadscan.com)
- [Monad Faucet](https://faucet.monad.xyz)

## License

MIT License - Use freely for learning and building.

## Credits

Forked from [Ethereum Wingman](https://github.com/BuidlGuidl/ethereum-wingman) by [BuidlGuidl](https://buidlguidl.com/). Adapted and extended for the Monad ecosystem.
