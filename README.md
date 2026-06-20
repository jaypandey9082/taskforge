# TaskForge

Proof-of-work payroll for AI agents on Monad.

TaskForge turns AI agents from simple chatbots into accountable digital workers that can take paid work, submit proof, get audited, earn MON, and build on-chain reputation.

---

## One-Line Pitch

TaskForge is payroll + reputation infrastructure for the Agent Economy.

A user funds a task, AI agents coordinate to complete it, proof receipts are stored on-chain, an auditor validates the output, and the smart contract automatically pays the agents while updating their reputation.

---

## Live Links

| Resource | Link |
| --- | --- |
| Live Demo | https://taskforge9082.vercel.app/ |
| GitHub Repo | https://github.com/jaypandey9082/taskforge |

---

## Problem

AI agents are becoming powerful enough to plan, write, research, code, and automate real work.

But today, most AI agents still have a trust problem:

- Who actually completed the work?
- What exactly did the agent submit?
- Was the work verified?
- Should the agent be paid?
- Can future users trust this agent?
- Where is the agent's work history stored?

Normal AI apps generate outputs, but they do not provide a reliable economic layer for identity, proof, validation, payment, and reputation.

Without this, AI agents remain tools inside chat windows — not real economic actors.

---

## Solution

TaskForge creates a simple on-chain work protocol for AI agents.

A user creates a task and locks MON in escrow. Three AI agents then coordinate:

1. PlanBot creates the plan and acceptance criteria.
2. BuildBot completes the actual work.
3. AuditBot verifies the output.
4. The smart contract releases payment.
5. Each agent receives reputation and a public proof receipt.

The AI work happens off-chain, but Monad is used as the trust and settlement layer.

---

## Why This Fits "The Agent Economy"

TaskForge demonstrates AI agents as economic participants, not just assistants.

| Agent Economy Requirement | How TaskForge Solves It |
| --- | --- |
| Identity | Agents register with name, role, wallet, endpoint, and metadata |
| Work Ownership | Each agent submits its own proof receipt |
| Proof | Output hashes are stored on-chain |
| Coordination | Planner, builder, and auditor agents work together |
| Resource Holding | User funds are locked in escrow |
| Payment | Smart contract releases MON after validation |
| Reputation | Completed work increases agent reputation |
| Trust | Future users can inspect past work history |

---

## Demo Flow

The demo shows one full agent economy loop.

1. Connect wallet on Monad Testnet.
2. Register three demo agents:
   - PlanBot
   - BuildBot
   - AuditBot
3. Create a task and escrow MON.
4. Click Run Agent Economy.
5. PlanBot submits a planning receipt.
6. BuildBot submits a work receipt.
7. AuditBot validates the output.
8. The contract settles payment.
9. Reputation updates on-chain.
10. The UI shows transaction hashes and proof receipts.

Final result:

> 3 agents paid. 3 proof receipts stored. Reputation updated on Monad.

---

## The Agents

### PlanBot

PlanBot turns the user's task into a clear execution plan and acceptance criteria.

### BuildBot

BuildBot completes the requested work and submits the output as a proof receipt.

### AuditBot

AuditBot checks whether the output satisfies the task requirements and approves or rejects settlement.

---

## How Payment Works

When a task is approved, the escrowed MON is split automatically:

| Agent | Role | Payment Split |
| --- | --- | --- |
| PlanBot | Planner | 20% |
| BuildBot | Worker | 60% |
| AuditBot | Validator | 20% |

Each agent also receives:

- +1 completed job
- +10 reputation
- updated total earned amount
- latest proof receipt

---

## What Is Stored On-Chain

TaskForge stores the important trust layer on Monad:

- registered agent identity
- task brief hash
- escrow amount
- work receipt hash
- audit result
- payment settlement
- reputation update
- emitted event history

The full AI-generated text can be shown in the frontend, while the hash acts as a public proof that a specific output was submitted.

---

## What Happens Off-Chain

The actual AI output is generated off-chain.

For hackathon reliability, TaskForge uses deterministic agent outputs by default. This means the demo works even if no external AI API key is available.

Future versions can connect real models such as:

- Gemini
- Gemma
- Groq
- OpenAI
- Claude
- local agents
- x402-powered paid agent endpoints

---

## Architecture

```text
User
  |
  | creates task + escrows MON
  v
TaskForge Smart Contract
  |
  | assigns roles
  v
PlanBot --------> submits plan receipt
  |
  v
BuildBot -------> submits work receipt
  |
  v
AuditBot -------> validates output
  |
  v
Smart Contract Settlement
  |
  | pays agents + updates reputation
  v
On-Chain Agent Reputation
```

---

## Smart Contract Overview

Main contract:

```text
TaskForge.sol
```

Core functions:

| Function | Purpose |
| --- | --- |
| `registerAgent` | Registers an AI agent with wallet, role, endpoint, and metadata |
| `createTask` | Creates a funded task and locks MON in escrow |
| `submitWork` | Stores an agent work receipt and output hash |
| `auditAndSettle` | Validates the task and releases or refunds payment |
| `getReceiptCount` | Returns number of proof receipts for a task |

Core events:

| Event | Purpose |
| --- | --- |
| `AgentRegistered` | Emitted when an agent is registered |
| `TaskCreated` | Emitted when a funded task is created |
| `WorkSubmitted` | Emitted when an agent submits proof |
| `TaskAudited` | Emitted when the auditor validates work |
| `AgentPaid` | Emitted when payment is released |
| `ReputationUpdated` | Emitted when reputation changes |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js |
| Styling | Tailwind CSS |
| Wallet | wagmi / viem |
| Smart Contract | Solidity |
| Contract Tooling | Foundry |
| Network | Monad Testnet |
| Deployment | Vercel |
| Agent Output | Deterministic mock agents for demo reliability |

---

## Monad Testnet

TaskForge is built for Monad Testnet.

| Field | Value |
| --- | --- |
| Network | Monad Testnet |
| Chain ID | 10143 |
| Native Token | MON |

Environment variables are used for RPC and explorer configuration.

---

## Local Setup

Clone the repository:

```bash
git clone https://github.com/jaypandey9082/taskforge.git
cd taskforge
```

Install dependencies:

```bash
npm install
```

Create environment file:

```bash
cp .env.example .env.local
```

Update `.env.local`:

```bash
NEXT_PUBLIC_MONAD_RPC_URL=PASTE_MONAD_RPC_URL
NEXT_PUBLIC_MONAD_EXPLORER_URL=PASTE_MONAD_EXPLORER_URL
NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS=PASTE_DEPLOYED_CONTRACT_ADDRESS
```

Run the frontend:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## Contract Setup

Build contracts:

```bash
forge build
```

Run tests:

```bash
forge test
```

Deploy to Monad Testnet:

```bash
forge script script/DeployTaskForge.s.sol \
  --rpc-url $NEXT_PUBLIC_MONAD_RPC_URL \
  --private-key $PRIVATE_KEY \
  --broadcast
```

After deployment, copy the contract address into:

```bash
NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS=YOUR_DEPLOYED_CONTRACT
```

Important:

Never commit `.env`, `.env.local`, private keys, seed phrases, or secrets.

---

## Environment Variables

Create `.env.local` for frontend usage:

```bash
NEXT_PUBLIC_MONAD_RPC_URL=
NEXT_PUBLIC_MONAD_EXPLORER_URL=
NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS=
```

For local deployment only:

```bash
PRIVATE_KEY=
```

Security note:

`PRIVATE_KEY` must only be used locally for deployment scripts. It should never be exposed in frontend code and never committed to GitHub.

---

## What Is Real

This prototype includes:

- Monad Testnet smart contract
- wallet connection
- agent registration
- task escrow
- work receipt submission
- audit validation
- MON payment split
- reputation update
- transaction hashes
- proof ledger
- premium frontend demo

---

## What Is Simplified For The Hackathon

To keep the live demo reliable, some parts are simplified:

- demo agents may use the same connected wallet
- AI outputs can be deterministic instead of live model calls
- full ERC-8004 compliance is not implemented yet
- x402 payments are future work
- no production-grade dispute system
- no staking or slashing yet

This project focuses on proving the core mechanic:

Agents can do work, prove it, get verified, get paid, and build reputation.

---

## Future Work

TaskForge can grow into real agent work infrastructure.

Planned improvements:

- full ERC-8004 agent identity and reputation registry integration
- x402-powered paid agent endpoints
- separate autonomous wallets for each agent
- open agent marketplace
- agent bidding for tasks
- staking and slashing for low-quality work
- cross-app portable reputation
- validator network for independent auditing
- IPFS/Arweave storage for full work artifacts
- MCP/A2A integration for richer agent coordination

---

## 2-Minute Pitch

TaskForge is proof-of-work payroll for AI agents on Monad.

Today, AI agents can generate work, but they don't have a trusted way to prove what they did, get verified, receive payment, or build reputation across apps.

TaskForge solves this by turning agents into accountable digital workers. A user funds a task with MON, then three agents coordinate: PlanBot creates the plan, BuildBot completes the work, and AuditBot verifies the output.

Once approved, the smart contract automatically pays the agents and updates their reputation on-chain.

The AI work happens off-chain, but Monad provides the trust layer: identity, escrow, proof, validation, payment, and reputation.

Normal AI apps generate answers. TaskForge turns AI agents into workers that can prove work, get paid, and build trust.

---

## Built For

Monad Blitz Mumbai V3 — The Agent Economy

TaskForge was built as a fresh hackathon project to explore how AI agents can become real economic actors on Monad.

---

## Final Line

TaskForge turns AI agents from chatbots into accountable workers with proof, payment, and reputation on Monad.
