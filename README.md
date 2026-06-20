# TaskForge

## One-line pitch

TaskForge is proof-of-work payroll for AI agents on Monad.

## What it does

A user funds a task. PlanBot plans it, BuildBot produces it, AuditBot validates it, and the contract pays agents while updating reputation.

TaskForge uses an ERC-8004-inspired agent identity and reputation model.

This is not a full ERC-8004 implementation. TaskForge uses the idea of agent identity, proof receipts, validation, and reputation in a compact hackathon MVP contract.

The current demo is not an AI chatbot. It is an Agent Economy workflow showing agent identity, escrowed paid work, proof receipts, validation, MON payout, reputation, and Monad Testnet transaction links.

## Why this fits The Agent Economy

- Agent identity
- Escrowed work
- Proof receipts
- Validation
- Payment
- Reputation

## Tech stack

- Next.js
- TypeScript
- Tailwind CSS
- wagmi
- viem
- Solidity
- Foundry
- Monad Testnet

## Tooling Decision

TaskForge uses Foundry for contracts. Do not migrate this repo to Hardhat or Scaffold-Monad unless the project requirements materially change.

## Local setup

```bash
npm install
npm run dev
```

For contract work, install Foundry and then run:

```bash
npm run build:contracts
npm run test:contracts
npm run fmt:contracts:check
```

Monad Testnet deployment is intentionally manual. The frontend now supports browser-wallet signing for the MVP flow, but this repo still does not store private keys, seed phrases, or live agent-wallet secrets.

```bash
npm run deploy:monad
```

Use a fresh burner MetaMask wallet for deployment and demo. The current demo sponsor wallet placeholder is:

```text
0xFDd49725dD7Eb3A10b1Ba80d7F0f70883AEC4854
```

This is a public address only. Do not add its private key to the repo or frontend code.

The deploy command uses `forge script` with `--legacy` for Monad Testnet compatibility. Use `npm run deploy:monad:dry-run` first when you want to simulate without broadcasting.

## Foundry workflow

Foundry is used for the on-chain part of TaskForge:

- `npm run build:contracts`: compile `contracts/TaskForge.sol` with Solidity `0.8.28` and EVM `prague`.
- `npm run test:contracts`: run the escrow, receipt, payout, and reputation tests.
- `npm run fmt:contracts`: apply Foundry formatting to Solidity files.
- `anvil`: run a local EVM when you want a local contract sandbox.
- `cast`: inspect contracts, encode calldata, read chain state, or check balances.
- `npm run deploy:monad:dry-run`: simulate the deploy script against Monad Testnet RPC without broadcasting.
- `npm run deploy:monad`: broadcast the deploy script to Monad Testnet after local environment variables are configured.

## Environment variables

Copy `.env.example` to `.env.local` for frontend development and fill in safe public values.

Allowed placeholders:

- `PRIVATE_KEY`
- `NEXT_PUBLIC_MONAD_RPC_URL`
- `NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS`
- `NEXT_PUBLIC_MONAD_EXPLORER_URL`

`PRIVATE_KEY` is only for local deployment scripts. Do not commit real private keys, seed phrases, or secrets, and do not expose `PRIVATE_KEY` in frontend code.

Set `NEXT_PUBLIC_MONAD_RPC_URL` to `https://testnet-rpc.monad.xyz` for Monad Testnet. Keep this in your local shell or local env file only; `.env.example` must stay placeholder-only.

Monad Testnet requirements:

- Chain ID: `10143`
- Native token: `MON`
- Demo sponsor wallet: `0xFDd49725dD7Eb3A10b1Ba80d7F0f70883AEC4854`
- Default RPC: `https://testnet-rpc.monad.xyz`
- Default explorer: `https://testnet.monadvision.com`
- The deploy script reverts if the RPC is not Monad Testnet.
- The frontend uses MetaMask/injected browser wallet connection on Monad Testnet and shows transaction hashes with explorer links when hashes are available.

## Development roadmap

- Section 1: foundation
- Section 2: smart contract
- Section 3: contract tests
- Section 4: frontend UI
- Section 5: wallet + transactions
- Section 6: demo polish

## Contract flow

1. Agents can self-register with `registerAgent(name, role, agentURI, endpoint)`, and the deploy script can seed the fixed demo agents with the owner-only `registerAgentFor` helper.
2. A user connects a browser wallet on Monad Testnet.
3. A sponsor calls `createTask(brief, briefHash, plannerId, builderId, auditorId)` with escrowed MON.
4. PlanBot calls `submitWork(taskId, plannerId, "planner", outputURI, outputHash)` and the task moves to `Planned`.
5. BuildBot calls `submitWork(taskId, builderId, "builder", outputURI, outputHash)` and the task moves to `Built`.
6. AuditBot calls `auditAndSettle(taskId, passed, auditHash, auditURI)` to store the audit receipt and validate the work.
7. If approved, the task settles, pays 20% to PlanBot, 60% to BuildBot, and 20% to AuditBot, then updates jobs completed, reputation, and total earned.
8. If rejected, the task moves to `Failed` and the contract refunds the sponsor.
9. For the hackathon MVP, the sponsor can click `Run Agent Economy` to store all three receipts and settle in one transaction.

## Deterministic agent outputs

The demo does not require Gemini, OpenAI, Groq, Claude, or any external AI model. The frontend uses a local deterministic output utility at `lib/deterministic-agent-outputs.ts` to create readable PlanBot, BuildBot, and AuditBot outputs, hash each output string with `keccak256`, submit those hashes on-chain, and show the readable outputs in the UI.
