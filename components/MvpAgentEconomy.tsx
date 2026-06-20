"use client";

import {
  Check,
  CircleDot,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  getAddress,
  isAddress,
  keccak256,
  parseEther,
  parseEventLogs,
  toHex,
  type Address,
  type Hash,
} from "viem";
import { monadTestnet } from "viem/chains";
import {
  useAccount,
  useChainId,
  useConnect,
  useDisconnect,
  useReadContracts,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { AgentCard } from "@/components/AgentCard";
import { AgentTimeline, type StageId } from "@/components/AgentTimeline";
import { ReceiptLedger } from "@/components/ReceiptLedger";
import type { ReceiptLedgerRow } from "@/components/ReceiptLedger";
import { StatCard } from "@/components/StatCard";
import { TaskConsole } from "@/components/TaskConsole";
import { TxChip } from "@/components/TxChip";
import { demoAgents } from "@/lib/agents";
import {
  TASKFORGE_AGENT_ADDRESSES,
  TASKFORGE_AGENT_IDS,
  TASKFORGE_CONTRACT_ADDRESS,
  taskForgeAbi,
} from "@/lib/contract";
import { createDeterministicAgentOutputs } from "@/lib/demoOutputs";
import {
  DEMO_SPONSOR_WALLET,
  MONAD_TESTNET,
  getMonadTestnetAddressUrl,
} from "@/lib/monad";
import { wagmiConfig } from "@/lib/wagmi";

const DEFAULT_BRIEF =
  "Create a 30-second launch pitch for a Monad agent economy app.";

const ESCROW_MON = "0.03";

type AgentId = keyof typeof TASKFORGE_AGENT_IDS;

const agentShares: Record<AgentId, string> = {
  planbot: "20%",
  buildbot: "60%",
  auditbot: "20%",
};

export function MvpAgentEconomy() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connectAsync, connectors, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  const { writeContractAsync, isPending: isWriting } = useWriteContract();

  const [completedStages, setCompletedStages] = useState<Set<StageId>>(new Set());
  const [activeStage, setActiveStage] = useState<StageId>("wallet");
  const [taskId, setTaskId] = useState<bigint | null>(null);
  const [createHash, setCreateHash] = useState<Hash | null>(null);
  const [runHash, setRunHash] = useState<Hash | null>(null);
  const [escrowAmount, setEscrowAmount] = useState(ESCROW_MON);
  const [taskCreatedAt, setTaskCreatedAt] = useState<string | null>(null);
  const [settledAt, setSettledAt] = useState<string | null>(null);
  const [flowMessage, setFlowMessage] = useState("Connect MetaMask on Monad Testnet to start.");
  const [flowError, setFlowError] = useState("");

  const contractAddress = useMemo(
    () => normalizeAddress(TASKFORGE_CONTRACT_ADDRESS),
    [],
  );
  const deterministicOutputs = useMemo(
    () => createDeterministicAgentOutputs(DEFAULT_BRIEF),
    [],
  );
  const agentAddresses = useMemo(
    () => ({
      planbot: normalizeAddress(TASKFORGE_AGENT_ADDRESSES.planbot),
      buildbot: normalizeAddress(TASKFORGE_AGENT_ADDRESSES.buildbot),
      auditbot: normalizeAddress(TASKFORGE_AGENT_ADDRESSES.auditbot),
    }),
    [],
  );

  const isConfigured = Boolean(contractAddress);
  const isOnMonad = chainId === MONAD_TESTNET.id;
  const viewContractUrl = contractAddress ? getMonadTestnetAddressUrl(contractAddress) : "";
  const connectedSponsorMatches = Boolean(
    address && getAddress(address) === getAddress(DEMO_SPONSOR_WALLET),
  );
  const canCreateTask = isConnected && isOnMonad && isConfigured && !taskId && isPositiveAmount(escrowAmount);
  const canRunEconomy = isConnected && isOnMonad && isConfigured && Boolean(taskId) && !runHash;
  const isBusy = isConnecting || isSwitching || isWriting;
  const taskStatus = getTaskStatus(completedStages, taskId);
  const transactionState = getTransactionState({
    createHash,
    runHash,
    isWriting,
    taskId,
  });
  const payoutPreview = useMemo(() => buildPayoutPreview(escrowAmount), [escrowAmount]);
  const receiptRows = useMemo<ReceiptLedgerRow[]>(
    () => [
      {
        complete: completedStages.has("funded"),
        output: deterministicOutputs.planbot,
        timestamp: completedStages.has("funded") ? (settledAt ?? "confirmed") : "pending",
        txHash: runHash,
      },
      {
        complete: completedStages.has("plan"),
        output: deterministicOutputs.buildbot,
        timestamp: completedStages.has("plan") ? (settledAt ?? "confirmed") : "pending",
        txHash: runHash,
      },
      {
        complete: completedStages.has("build"),
        output: deterministicOutputs.auditbot,
        timestamp: completedStages.has("build") ? (settledAt ?? "confirmed") : "pending",
        txHash: runHash,
      },
    ],
    [completedStages, deterministicOutputs, runHash, settledAt],
  );

  const agentReads = useReadContracts({
    contracts:
      contractAddress && isConfigured
        ? demoAgents.map((agent) => ({
            address: contractAddress,
            abi: taskForgeAbi,
            functionName: "agents",
            args: [TASKFORGE_AGENT_IDS[agent.id]],
          }))
        : [],
    query: {
      enabled: Boolean(contractAddress && isConfigured),
    },
  });

  const agentStats = useMemo(
    () =>
      demoAgents.map((agent, index) => {
        const result = agentReads.data?.[index]?.result;
        if (!result) {
          return {
            reputation: BigInt(agent.reputation),
            totalEarned: parseEther(agent.earnedMon),
            jobsCompleted: 0n,
            active: false,
          };
        }

        return {
          jobsCompleted: toBigIntValue(result[5]),
          reputation: toBigIntValue(result[6]),
          totalEarned: toBigIntValue(result[7]),
          active: result[8],
        };
      }),
    [agentReads.data],
  );

  async function connectWallet() {
    setFlowError("");
    const connector = connectors[0];
    if (!connector) {
      setFlowError("No injected MetaMask-compatible wallet found. Install MetaMask and refresh.");
      return;
    }

    await connectAsync({ connector });
    setFlowMessage("MetaMask connected. Switch to Monad Testnet if prompted.");
  }

  async function ensureMonadTestnet() {
    if (chainId === MONAD_TESTNET.id) {
      return;
    }

    await switchChainAsync({ chainId: monadTestnet.id });
    setFlowMessage("Wallet switched to Monad Testnet.");
  }

  async function createFundedTask() {
    if (!contractAddress) {
      setFlowError("Add the deployed TaskForge contract address to .env.local.");
      return;
    }

    try {
      setFlowError("");
      const normalizedEscrow = escrowAmount.trim() || ESCROW_MON;
      setActiveStage("wallet");
      setFlowMessage(`Waiting for wallet approval to escrow ${normalizedEscrow} testnet MON...`);
      await ensureMonadTestnet();

      const briefHash = keccak256(toHex(DEFAULT_BRIEF));
      const hash = await writeContractAsync({
        address: contractAddress,
        abi: taskForgeAbi,
        functionName: "createTask",
        args: [
          DEFAULT_BRIEF,
          briefHash,
          TASKFORGE_AGENT_IDS.planbot,
          TASKFORGE_AGENT_IDS.buildbot,
          TASKFORGE_AGENT_IDS.auditbot,
        ],
        value: parseEther(normalizedEscrow),
      });

      setCreateHash(hash);
      setFlowMessage("Funding transaction submitted. Waiting for Monad confirmation...");

      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
      const fundedLogs = parseEventLogs({
        abi: taskForgeAbi,
        eventName: "TaskCreated",
        logs: receipt.logs,
      });
      const fundedTaskId = fundedLogs[0]?.args.taskId;

      if (!fundedTaskId) {
        throw new Error("TaskCreated event was not found in the transaction receipt.");
      }

      setTaskId(fundedTaskId);
      setTaskCreatedAt(formatTimestamp(new Date()));
      setCompletedStages((current) => addStages(current, ["wallet"]));
      setFlowMessage(`Task #${fundedTaskId.toString()} funded with ${normalizedEscrow} MON.`);
    } catch (error) {
      setFlowError(getErrorMessage(error));
      setFlowMessage("Funding did not complete.");
    }
  }

  async function runAgentEconomy() {
    if (!contractAddress || !taskId || !address) {
      setFlowError("Create a funded task before running the agent economy.");
      return;
    }

    try {
      setFlowError("");
      setActiveStage("funded");
      setFlowMessage("Waiting for wallet approval to run PlanBot, BuildBot, and AuditBot...");
      await ensureMonadTestnet();

      const hash = await writeContractAsync({
        address: contractAddress,
        abi: taskForgeAbi,
        functionName: "runAgentEconomy",
        args: [
          taskId,
          deterministicOutputs.planbot.outputURI,
          deterministicOutputs.planbot.hash,
          deterministicOutputs.buildbot.outputURI,
          deterministicOutputs.buildbot.hash,
          deterministicOutputs.auditbot.outputURI,
          deterministicOutputs.auditbot.hash,
        ],
      });

      setRunHash(hash);
      setFlowMessage("Agent economy transaction submitted. Waiting for Monad settlement...");

      await waitForTransactionReceipt(wagmiConfig, { hash });
      for (const stage of ["funded", "plan", "build", "audit", "settled"] as StageId[]) {
        setActiveStage(stage);
        setCompletedStages((current) => addStages(current, [stage]));
        await sleep(240);
      }
      setSettledAt(formatTimestamp(new Date()));
      setFlowMessage("3 agents paid. 3 proof receipts stored. Reputation updated on Monad.");
      await agentReads.refetch();
    } catch (error) {
      setFlowError(getErrorMessage(error));
      setFlowMessage("Agent economy run did not complete.");
    }
  }

  return (
    <main className="min-h-screen bg-bg text-textPrimary">
      <section className="mx-auto flex min-h-screen w-full max-w-[1540px] flex-col gap-5 px-4 py-4 sm:px-6 lg:px-7">
        <header className="grid gap-6 border-b border-borderSubtle pb-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-md border border-borderStrong bg-surfaceElevated text-sm font-semibold text-accent">
              TF
            </div>
            <div>
              <h1 className="text-5xl font-semibold leading-none tracking-normal sm:text-7xl">
                TaskForge
              </h1>
              <p className="mt-4 max-w-4xl text-2xl leading-9 text-textSecondary">
                Proof-of-work payroll for AI agents on Monad.
              </p>
              <p className="mt-3 text-sm font-medium text-textMuted">
                Identity · Escrow · Proof · Audit · Payment · Reputation
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  className="inline-flex min-h-11 items-center rounded-md border border-accent/55 bg-accent px-4 py-2 text-sm font-semibold text-textPrimary transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-45"
                  disabled={!canRunEconomy || isBusy}
                  onClick={runAgentEconomy}
                  type="button"
                >
                  Run Agent Economy
                </button>
                {viewContractUrl ? (
                  <a
                    className="inline-flex min-h-11 items-center rounded-md border border-borderSubtle bg-surfaceElevated px-4 py-2 text-sm font-semibold text-textSecondary transition hover:border-borderStrong hover:text-textPrimary"
                    href={viewContractUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    View Contract
                  </a>
                ) : (
                  <button
                    className="inline-flex min-h-11 items-center rounded-md border border-borderSubtle bg-surfaceElevated px-4 py-2 text-sm font-semibold text-textMuted opacity-60"
                    disabled
                    type="button"
                  >
                    View Contract
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[820px] lg:grid-cols-4">
            <StatCard label="Network" value={MONAD_TESTNET.name} tone={isOnMonad ? "green" : "warning"} />
            <StatCard label="Chain ID" value={MONAD_TESTNET.id.toString()} tone="purple" />
            <StatCard label="Sponsor" value={shortAddress(DEMO_SPONSOR_WALLET)} tone="neutral" />
            <StatCard
              label="Wallet"
              value={isConnected && address ? shortAddress(address) : "Not connected"}
              tone={connectedSponsorMatches ? "green" : isConnected ? "warning" : "neutral"}
            />
          </div>
        </header>

        <LiveAgentEconomyPanel
          brief={DEFAULT_BRIEF}
          connectedWallet={address ?? null}
          contractAddress={contractAddress}
          escrowAmount={escrowAmount}
          taskCreatedAt={taskCreatedAt}
          taskId={taskId}
          taskStatus={taskStatus}
          transactionState={transactionState}
        />

        <section className="grid flex-1 gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0">
            <div className="grid gap-0 rounded-md border border-borderSubtle bg-surface shadow-panel lg:grid-cols-[minmax(0,1fr)_330px]">
              <div className="p-5">
                <TaskConsole
                  activeStage={activeStage}
                  brief={DEFAULT_BRIEF}
                  canCreateTask={canCreateTask}
                  canRunEconomy={canRunEconomy}
                  connectedSponsorMatches={connectedSponsorMatches}
                  demoSponsorWallet={DEMO_SPONSOR_WALLET}
                  escrowAmount={escrowAmount}
                  flowError={flowError}
                  isBusy={isBusy}
                  isConfigured={isConfigured}
                  isConnected={isConnected}
                  isConnecting={isConnecting}
                  isOnMonad={isOnMonad}
                  isSwitching={isSwitching}
                  isWriting={isWriting}
                  onConnect={connectWallet}
                  onCreateTask={createFundedTask}
                  onDisconnect={() => disconnect()}
                  onEscrowAmountChange={setEscrowAmount}
                  onRunEconomy={runAgentEconomy}
                  onSwitchNetwork={ensureMonadTestnet}
                  shortAddress={shortAddress}
                  taskId={taskId}
                  txHash={createHash}
                />
              </div>

              <div className="border-t border-borderSubtle p-5 lg:border-l lg:border-t-0">
                <p className="text-xs font-medium uppercase text-textMuted">Settlement packet</p>
                <h2 className="mt-2 text-2xl font-semibold text-textPrimary">Escrow routing</h2>
                <div className="mt-5 space-y-3">
                  <SettlementRow label="PlanBot" share="20%" value={payoutPreview.planbot} />
                  <SettlementRow label="BuildBot" share="60%" value={payoutPreview.buildbot} strong />
                  <SettlementRow label="AuditBot" share="20%" value={payoutPreview.auditbot} />
                </div>
                <div className="mt-5 rounded-sm border border-borderSubtle bg-bg/45 px-3 py-3">
                  <p className="text-xs font-medium uppercase text-textMuted">Contract action</p>
                  <p className="mt-2 text-sm leading-6 text-textSecondary">
                    The run action stores three receipt hashes, settles escrow, and updates agent
                    reputation in one demo transaction.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <SectionHeader
                title="Agent Timeline"
                subtitle="Escrow funded → proof receipts → payout → reputation."
              />
              <AgentTimeline activeStage={activeStage} completedStages={completedStages} />
            </div>

            <div
              className={`mt-5 rounded-md border px-5 py-4 shadow-settlement ${
                completedStages.has("settled")
                  ? "border-success/45 bg-success/10"
                  : "border-borderSubtle bg-surface"
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <Check
                  className={completedStages.has("settled") ? "text-success" : "text-textMuted"}
                  size={18}
                />
                <p
                  className={`font-medium ${
                    completedStages.has("settled") ? "text-success" : "text-textSecondary"
                  }`}
                >
                  {flowMessage}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <ReceiptLedger
                completedStages={completedStages}
                outputs={deterministicOutputs}
                receipts={receiptRows}
              />
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              <div className="lg:col-span-3">
                <SectionHeader
                  title="Agent Cards"
                  subtitle="Identity, wallet, reputation, earnings, activity, and latest proof."
                />
              </div>
              {demoAgents.map((agent, index) => {
                const stats = agentStats[index];
                const agentAddress = agentAddresses[agent.id];

                return (
                  <AgentCard
                    addressLabel={agentAddress ? shortAddress(agentAddress) : "not configured"}
                    agent={agent}
                    key={agent.id}
                    latestProofHash={getLatestProofHash(agent.id, deterministicOutputs, completedStages)}
                    payout={payoutPreview[agent.id]}
                    share={agentShares[agent.id]}
                    stats={stats}
                  />
                );
              })}
            </div>
          </div>

          <aside className="min-w-0">
            <div className="rounded-md border border-borderSubtle bg-surface p-5 shadow-panel">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase text-textMuted">
                    Monad transactions
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-textPrimary">Proof rail</h2>
                </div>
                <span className="inline-flex items-center gap-2 rounded-sm border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                  <CircleDot size={12} />
                  Testnet
                </span>
              </div>

              <div className="mt-5 space-y-3">
                <TxChip
                  hash={createHash}
                  label="Task funded"
                  value={`${escrowAmount || ESCROW_MON} MON escrow`}
                />
                <TxChip
                  hash={runHash}
                  label="Agent economy settled"
                  value="3 receipts + 3 payouts"
                />
              </div>
            </div>

            <div
              className={`mt-5 rounded-md border p-5 shadow-settlement ${
                completedStages.has("settled")
                  ? "border-success/45 bg-success/10"
                  : "border-borderSubtle bg-surface"
              }`}
            >
              <p className="text-xs font-medium uppercase text-textMuted">Final settlement</p>
              <p className="mt-3 text-2xl font-semibold leading-8 text-textPrimary">
                3 agents paid. 3 proof receipts stored. Reputation updated on Monad.
              </p>
              <div className="mt-4 h-px bg-borderSubtle" />
              <p className="mt-4 text-sm leading-6 text-textSecondary">
                The demo closes with a visible transaction hash and updated agent ledger metrics.
              </p>
            </div>

            <div className="mt-5 rounded-md border border-borderSubtle bg-surface p-4">
              <p className="text-xs font-medium uppercase text-textMuted">
                Demo sponsor wallet
              </p>
              <p className="mt-2 break-all font-mono text-sm text-textSecondary">
                {DEMO_SPONSOR_WALLET}
              </p>
              <p className="mt-3 text-sm leading-6 text-textMuted">
                Use a fresh burner MetaMask wallet funded with test MON for deployment and demo.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <StatCard label="Payout split" value="20 / 60 / 20" />
              <StatCard label="Brief hash" value="keccak256" />
              <StatCard label="Receipts" value="3 on-chain" />
              <StatCard label="Task id" value={taskId ? `#${taskId.toString()}` : "pending"} />
            </div>
          </aside>
        </section>

        <footer className="grid gap-3 border-t border-borderSubtle py-5 text-sm text-textMuted md:grid-cols-[1fr_auto_auto_auto]">
          <p>Built for Monad Blitz Mumbai V3</p>
          <p>Monad Testnet</p>
          <p className="break-all font-mono">
            {contractAddress ?? "NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS"}
          </p>
          <a
            className="font-medium text-textSecondary transition hover:text-accent"
            href="https://github.com/your-org/taskforge"
            rel="noreferrer"
            target="_blank"
          >
            GitHub placeholder
          </a>
        </footer>
      </section>
    </main>
  );
}

function SettlementRow({
  label,
  share,
  strong = false,
  value,
}: {
  label: string;
  share: string;
  strong?: boolean;
  value: string;
}) {
  return (
    <div
      className={`grid grid-cols-[1fr_auto] gap-3 rounded-sm border px-3 py-3 ${
        strong
          ? "border-accent/35 bg-accentSoft"
          : "border-borderSubtle bg-surfaceElevated"
      }`}
    >
      <div>
        <p className="font-medium text-textPrimary">{label}</p>
        <p className="mt-1 text-xs font-medium uppercase text-textMuted">{share} allocation</p>
      </div>
      <p className="self-center text-sm font-semibold text-textPrimary">{value}</p>
    </div>
  );
}

function LiveAgentEconomyPanel({
  brief,
  connectedWallet,
  contractAddress,
  escrowAmount,
  taskCreatedAt,
  taskId,
  taskStatus,
  transactionState,
}: {
  brief: string;
  connectedWallet: string | null;
  contractAddress: string | null;
  escrowAmount: string;
  taskCreatedAt: string | null;
  taskId: bigint | null;
  taskStatus: string;
  transactionState: string;
}) {
  return (
    <section className="rounded-md border border-borderSubtle bg-surface shadow-panel">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-borderSubtle px-5 py-4">
        <div>
          <p className="text-xs font-medium uppercase text-textMuted">Live Agent Economy Panel</p>
          <h2 className="mt-1 text-xl font-semibold text-textPrimary">Task execution state</h2>
        </div>
        <p className="text-sm text-textMuted">
          {taskCreatedAt ? `Created ${taskCreatedAt}` : "Waiting for funded task"}
        </p>
      </div>

      <div className="grid gap-px bg-borderSubtle md:grid-cols-2 xl:grid-cols-4">
        <PanelCell className="md:col-span-2" label="Current task brief" value={brief} />
        <PanelCell label="Escrow amount" value={`${escrowAmount || ESCROW_MON} MON`} />
        <PanelCell label="Task status" value={taskStatus} tone={taskStatus === "Settled" ? "success" : "default"} />
        <PanelCell label="Task ID" value={taskId ? `#${taskId.toString()}` : "Pending"} />
        <PanelCell
          label="Contract address"
          mono
          value={contractAddress ?? "Not configured"}
        />
        <PanelCell
          label="Connected wallet"
          mono
          value={connectedWallet ?? "Not connected"}
        />
        <PanelCell className="md:col-span-2" label="Transaction state" value={transactionState} />
      </div>
    </section>
  );
}

function PanelCell({
  className = "",
  label,
  mono = false,
  tone = "default",
  value,
}: {
  className?: string;
  label: string;
  mono?: boolean;
  tone?: "default" | "success";
  value: string;
}) {
  return (
    <div className={`bg-surface px-4 py-4 ${className}`}>
      <p className="text-xs font-medium uppercase text-textMuted">{label}</p>
      <p
        className={`mt-2 text-sm leading-6 ${
          mono ? "break-all font-mono" : "font-medium"
        } ${tone === "success" ? "text-success" : "text-textSecondary"}`}
      >
        {value}
      </p>
    </div>
  );
}

function SectionHeader({ subtitle, title }: { subtitle: string; title: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-xl font-semibold text-textPrimary">{title}</h2>
      <p className="text-sm text-textMuted">{subtitle}</p>
    </div>
  );
}

function getTaskStatus(completedStages: Set<StageId>, taskId: bigint | null) {
  if (completedStages.has("settled")) {
    return "Settled";
  }

  if (completedStages.has("audit")) {
    return "Payout settling";
  }

  if (completedStages.has("build")) {
    return "Audit passed";
  }

  if (completedStages.has("plan")) {
    return "Build submitted";
  }

  if (completedStages.has("funded")) {
    return "Plan submitted";
  }

  if (completedStages.has("wallet") || taskId) {
    return "Escrow funded";
  }

  return "Draft";
}

function getTransactionState({
  createHash,
  isWriting,
  runHash,
  taskId,
}: {
  createHash: Hash | null;
  isWriting: boolean;
  runHash: Hash | null;
  taskId: bigint | null;
}) {
  if (isWriting) {
    return "Wallet transaction pending";
  }

  if (runHash) {
    return "Agent economy settlement submitted";
  }

  if (taskId && createHash) {
    return "Funded task confirmed";
  }

  if (createHash) {
    return "Funding transaction submitted";
  }

  return "No transaction submitted";
}

function buildPayoutPreview(escrowAmount: string): Record<AgentId, string> {
  const amount = Number.parseFloat(escrowAmount);

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      planbot: "0 MON",
      buildbot: "0 MON",
      auditbot: "0 MON",
    };
  }

  return {
    planbot: `${formatMon(amount * 0.2)} MON`,
    buildbot: `${formatMon(amount * 0.6)} MON`,
    auditbot: `${formatMon(amount * 0.2)} MON`,
  };
}

function formatMon(value: number) {
  return value.toFixed(6).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
}

function isPositiveAmount(value: string) {
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) && amount > 0;
}

function formatTimestamp(date: Date) {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getLatestProofHash(
  agentId: AgentId,
  outputs: ReturnType<typeof createDeterministicAgentOutputs>,
  completedStages: Set<StageId>,
) {
  const proofStage: Record<AgentId, StageId> = {
    planbot: "funded",
    buildbot: "plan",
    auditbot: "build",
  };

  return completedStages.has(proofStage[agentId])
    ? `${outputs[agentId].hash.slice(0, 10)}...${outputs[agentId].hash.slice(-8)}`
    : null;
}

function normalizeAddress(value: string): Address | null {
  return isAddress(value) ? getAddress(value) : null;
}

function shortAddress(value: string) {
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function toBigIntValue(value: string | number | bigint) {
  return BigInt(value);
}

function addStages(current: Set<StageId>, stages: StageId[]) {
  const next = new Set(current);
  stages.forEach((stage) => next.add(stage));
  return next;
}

async function sleep(ms: number) {
  await new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Transaction failed or was rejected.";
}
