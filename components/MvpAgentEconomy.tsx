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
  getMonadTestnetTxUrl,
} from "@/lib/monad";
import { wagmiConfig } from "@/lib/wagmi";

const DEFAULT_BRIEF =
  "Create a 30-second launch pitch for a Monad agent economy app.";

const ESCROW_MON = "0.03";
const DEMO_ONLY = true;
const taskForgeRuntimeAbi = taskForgeAbi as any;

type AgentId = keyof typeof TASKFORGE_AGENT_IDS;
type WriteActionId = "register" | "create" | "planner" | "builder" | "audit";
type TxPhase = "idle" | "wallet" | "pending" | "confirmed" | "error";
type OnchainReceipt = {
  outputHash: Hash;
  timestamp: bigint;
};
type TaskSnapshot = {
  status: number;
  settled: boolean;
};

type TxState = {
  confirmedAt: string | null;
  error: string;
  hash: Hash | null;
  message: string;
  phase: TxPhase;
};

const agentShares: Record<AgentId, string> = {
  planbot: "20%",
  buildbot: "60%",
  auditbot: "20%",
};

const writeActionLabels: Record<WriteActionId, string> = {
  register: "Register demo agents",
  create: "Create funded task",
  planner: "Submit planner receipt",
  builder: "Submit builder receipt",
  audit: "Submit audit and settle",
};

const initialTxState: TxState = {
  confirmedAt: null,
  error: "",
  hash: null,
  message: "Not submitted",
  phase: "idle",
};

const initialTxStates: Record<WriteActionId, TxState> = {
  register: { ...initialTxState },
  create: { ...initialTxState },
  planner: { ...initialTxState },
  builder: { ...initialTxState },
  audit: { ...initialTxState },
};

function getNextAction({
  agentsActive,
  auditComplete,
  builderComplete,
  plannerComplete,
  taskId,
}: {
  agentsActive: boolean;
  auditComplete: boolean;
  builderComplete: boolean;
  plannerComplete: boolean;
  taskId: bigint | null;
}): WriteActionId | null {
  if (!agentsActive) {
    return "register";
  }

  if (!taskId) {
    return "create";
  }

  if (!plannerComplete) {
    return "planner";
  }

  if (!builderComplete) {
    return "builder";
  }

  if (!auditComplete) {
    return "audit";
  }

  return null;
}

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
  const [escrowAmount, setEscrowAmount] = useState(ESCROW_MON);
  const [latestReceiptCount, setLatestReceiptCount] = useState<bigint>(0n);
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);
  const [onchainReceipts, setOnchainReceipts] = useState<OnchainReceipt[]>([]);
  const [taskSnapshot, setTaskSnapshot] = useState<TaskSnapshot | null>(null);
  const [taskCreatedAt, setTaskCreatedAt] = useState<string | null>(null);
  const [txStates, setTxStates] = useState<Record<WriteActionId, TxState>>(initialTxStates);
  const [flowMessage, setFlowMessage] = useState(
    DEMO_ONLY
      ? "Pitch demo ready. No wallet required."
      : "Connect MetaMask on Monad Testnet to start.",
  );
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
  const payoutPreview = useMemo(() => buildPayoutPreview(escrowAmount), [escrowAmount]);

  const agentReads = useReadContracts({
    contracts:
      contractAddress && isConfigured
        ? demoAgents.map((agent) => ({
            address: contractAddress,
            abi: taskForgeRuntimeAbi,
            functionName: "agents",
            args: [TASKFORGE_AGENT_IDS[agent.id]],
          }))
        : [],
    query: {
      enabled: Boolean(contractAddress && isConfigured),
    },
  });

  const taskReads = useReadContracts({
    contracts:
      contractAddress && taskId
        ? [
            {
              address: contractAddress,
              abi: taskForgeRuntimeAbi,
              functionName: "getTask",
              args: [taskId],
            },
            {
              address: contractAddress,
              abi: taskForgeRuntimeAbi,
              functionName: "getReceiptCount",
              args: [taskId],
            },
            {
              address: contractAddress,
              abi: taskForgeRuntimeAbi,
              functionName: "getReceipts",
              args: [taskId],
            },
          ]
        : [],
    query: {
      enabled: Boolean(contractAddress && taskId),
    },
  });

  const onchainAgentStats = useMemo(
    () =>
      demoAgents.map((agent, index) => {
        const result = agentReads.data?.[index]?.result as
          | readonly unknown[]
          | undefined;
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
          active: Boolean(result[8]),
        };
      }),
    [agentReads.data],
  );

  const demoSettled = completedStages.has("settled");
  const demoAgentStats = useMemo(
    () =>
      demoAgents.map((agent) => ({
        active: true,
        jobsCompleted: demoSettled ? 1n : 0n,
        reputation: demoSettled ? 10n : BigInt(agent.reputation),
        totalEarned: demoSettled
          ? parseEther(payoutPreview[agent.id].replace(" MON", ""))
          : parseEther(agent.earnedMon),
      })),
    [demoSettled, payoutPreview],
  );
  const agentStats = DEMO_ONLY ? demoAgentStats : onchainAgentStats;

  const taskReadResult = taskReads.data?.[0]?.result as
    | readonly unknown[]
    | undefined;
  const receiptCountResult = taskReads.data?.[1]?.result;
  const receiptsReadResult = taskReads.data?.[2]?.result;
  const currentReceiptCount = receiptCountResult
    ? toBigIntValue(receiptCountResult)
    : latestReceiptCount;
  const currentReceipts = (receiptsReadResult as OnchainReceipt[] | undefined) ?? onchainReceipts;
  const currentTaskSnapshot =
    taskReadResult ? getTaskSnapshotFromResult(taskReadResult) : taskSnapshot;
  const agentsActive = agentStats.every((stats) => stats.active);
  const registerComplete = txStates.register.phase === "confirmed" || agentsActive;
  const createComplete = Boolean(taskId || createHash);
  const plannerComplete = currentReceiptCount >= 1n || txStates.planner.phase === "confirmed";
  const builderComplete = currentReceiptCount >= 2n || txStates.builder.phase === "confirmed";
  const auditComplete =
    currentReceiptCount >= 3n ||
    txStates.audit.phase === "confirmed" ||
    Boolean(currentTaskSnapshot?.settled);
  const canRegisterAgents = DEMO_ONLY || (isConnected && isOnMonad && isConfigured && !agentsActive);
  const canCreateTask =
    DEMO_ONLY || (isConnected && isOnMonad && isConfigured && registerComplete && !taskId && isPositiveAmount(escrowAmount));
  const canSubmitPlanner =
    DEMO_ONLY || (isConnected && isOnMonad && isConfigured && Boolean(taskId) && !plannerComplete);
  const canSubmitBuilder =
    DEMO_ONLY || (isConnected && isOnMonad && isConfigured && Boolean(taskId) && plannerComplete && !builderComplete);
  const canAuditAndSettle =
    DEMO_ONLY || (isConnected && isOnMonad && isConfigured && Boolean(taskId) && builderComplete && !auditComplete);
  const nextAction = DEMO_ONLY ? "register" : getNextAction({
    agentsActive,
    auditComplete,
    builderComplete,
    plannerComplete,
    taskId,
  });
  const hasActiveTx = Object.values(txStates).some(
    (txState) => txState.phase === "wallet" || txState.phase === "pending",
  );
  const isBusy = isConnecting || isSwitching || isWriting || hasActiveTx;
  const canRunEconomy =
    DEMO_ONLY ||
    (Boolean(nextAction) &&
    ((nextAction === "register" && canRegisterAgents) ||
      (nextAction === "create" && canCreateTask) ||
      (nextAction === "planner" && canSubmitPlanner) ||
      (nextAction === "builder" && canSubmitBuilder) ||
      (nextAction === "audit" && canAuditAndSettle)));
  const taskStatus = getTaskStatusFromSnapshot(currentTaskSnapshot, taskId);
  const transactionState = getTransactionState(txStates, lastRefreshAt);
  const receiptRows = useMemo<ReceiptLedgerRow[]>(
    () => [
      {
        complete: plannerComplete,
        output: deterministicOutputs.planbot,
        timestamp: formatReceiptTimestamp(currentReceipts[0], txStates.planner.confirmedAt),
        txHash: txStates.planner.hash,
      },
      {
        complete: builderComplete,
        output: deterministicOutputs.buildbot,
        timestamp: formatReceiptTimestamp(currentReceipts[1], txStates.builder.confirmedAt),
        txHash: txStates.builder.hash,
      },
      {
        complete: auditComplete,
        output: deterministicOutputs.auditbot,
        timestamp: formatReceiptTimestamp(currentReceipts[2], txStates.audit.confirmedAt),
        txHash: txStates.audit.hash,
      },
    ],
    [
      auditComplete,
      builderComplete,
      currentReceipts,
      deterministicOutputs,
      plannerComplete,
      txStates.audit.confirmedAt,
      txStates.audit.hash,
      txStates.builder.confirmedAt,
      txStates.builder.hash,
      txStates.planner.confirmedAt,
      txStates.planner.hash,
    ],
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

    await switchChainAsync({ chainId: MONAD_TESTNET.id });
    setFlowMessage("Wallet switched to Monad Testnet.");
  }

  function updateTxState(actionId: WriteActionId, patch: Partial<TxState>) {
    setTxStates((current) => ({
      ...current,
      [actionId]: {
        ...current[actionId],
        ...patch,
      },
    }));
  }

  async function refreshOnchainState(targetTaskId = taskId) {
    const refreshes: Array<Promise<unknown>> = [agentReads.refetch()];

    if (contractAddress && targetTaskId) {
      refreshes.push(taskReads.refetch());
    }

    await Promise.allSettled(refreshes);
    setLastRefreshAt(formatTimestamp(new Date()));
  }

  async function executeWriteAction({
    actionId,
    afterConfirmed,
    write,
  }: {
    actionId: WriteActionId;
    afterConfirmed?: (hash: Hash) => Promise<void> | void;
    write: () => Promise<Hash>;
  }) {
    const label = writeActionLabels[actionId];

    if (!contractAddress) {
      setFlowError("Add the deployed TaskForge contract address to .env.local.");
      return;
    }

    try {
      setFlowError("");
      updateTxState(actionId, {
        confirmedAt: null,
        error: "",
        hash: null,
        message: "Preparing demo transaction",
        phase: "wallet",
      });
      setFlowMessage(`${label}: waiting for wallet approval...`);
      await ensureMonadTestnet();

      const hash = await write();
      updateTxState(actionId, {
        hash,
        message: "Transaction pending",
        phase: "pending",
      });
      setFlowMessage(`${label}: transaction pending ${shortHash(hash)}.`);

      await waitForTransactionReceipt(wagmiConfig, { hash });
      updateTxState(actionId, {
        confirmedAt: formatTimestamp(new Date()),
        hash,
        message: "Transaction confirmed",
        phase: "confirmed",
      });
      setFlowMessage(`${label}: transaction confirmed ${shortHash(hash)}.`);

      await afterConfirmed?.(hash);
      await refreshOnchainState();
    } catch (error) {
      const message = getErrorMessage(error);
      updateTxState(actionId, {
        error: message,
        message,
        phase: "error",
      });
      setFlowError(message);
      setFlowMessage(`${label}: transaction did not complete.`);
    }
  }

  async function registerDemoAgents() {
    if (!contractAddress) {
      setFlowError("Add the deployed TaskForge contract address to .env.local.");
      return;
    }

    await executeWriteAction({
      actionId: "register",
      afterConfirmed: async () => {
        await refreshOnchainState();
      },
      write: () =>
        writeContractAsync({
          address: contractAddress,
          abi: taskForgeRuntimeAbi,
          functionName: "registerDemoAgents",
          args: [
            TASKFORGE_AGENT_ADDRESSES.planbot,
            TASKFORGE_AGENT_ADDRESSES.buildbot,
            TASKFORGE_AGENT_ADDRESSES.auditbot,
          ],
        }),
    });
  }

  async function createFundedTask() {
    if (!contractAddress) {
      setFlowError("Add the deployed TaskForge contract address to .env.local.");
      return;
    }

    const normalizedEscrow = escrowAmount.trim() || ESCROW_MON;
    const briefHash = keccak256(toHex(DEFAULT_BRIEF));
    setActiveStage("wallet");

    await executeWriteAction({
      actionId: "create",
      afterConfirmed: async (hash) => {
        const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
        const fundedLogs = parseEventLogs({
          abi: taskForgeRuntimeAbi,
          eventName: "TaskCreated",
          logs: receipt.logs,
        }) as Array<{ args: { taskId?: bigint } }>;
        const fundedTaskId = fundedLogs[0]?.args.taskId;

        if (!fundedTaskId) {
          throw new Error("TaskCreated event was not found in the transaction receipt.");
        }

        setCreateHash(hash);
        setTaskId(fundedTaskId);
        setTaskCreatedAt(formatTimestamp(new Date()));
        setCompletedStages((current) => addStages(current, ["wallet"]));
        await refreshOnchainState(fundedTaskId);
      },
      write: () =>
        writeContractAsync({
          address: contractAddress,
          abi: taskForgeRuntimeAbi,
          functionName: "createTask",
          args: [
            DEFAULT_BRIEF,
            briefHash,
            TASKFORGE_AGENT_IDS.planbot,
            TASKFORGE_AGENT_IDS.buildbot,
            TASKFORGE_AGENT_IDS.auditbot,
          ],
          value: parseEther(normalizedEscrow),
        }),
    });
  }

  async function submitPlannerReceipt() {
    if (!contractAddress || !taskId) {
      setFlowError("Create a funded task before submitting the planner receipt.");
      return;
    }

    setActiveStage("funded");
    await executeWriteAction({
      actionId: "planner",
      afterConfirmed: async () => {
        setCompletedStages((current) => addStages(current, ["funded"]));
        await refreshOnchainState(taskId);
      },
      write: () =>
        writeContractAsync({
          address: contractAddress,
          abi: taskForgeRuntimeAbi,
          functionName: "submitPlannerReceipt",
          args: [
            taskId,
            deterministicOutputs.planbot.outputURI,
            deterministicOutputs.planbot.hash,
          ],
        }),
    });
  }

  async function submitBuilderReceipt() {
    if (!contractAddress || !taskId) {
      setFlowError("Submit the planner receipt before submitting the builder receipt.");
      return;
    }

    setActiveStage("plan");
    await executeWriteAction({
      actionId: "builder",
      afterConfirmed: async () => {
        setCompletedStages((current) => addStages(current, ["plan"]));
        await refreshOnchainState(taskId);
      },
      write: () =>
        writeContractAsync({
          address: contractAddress,
          abi: taskForgeRuntimeAbi,
          functionName: "submitBuilderReceipt",
          args: [
            taskId,
            deterministicOutputs.buildbot.outputURI,
            deterministicOutputs.buildbot.hash,
          ],
        }),
    });
  }

  async function submitAuditAndSettle() {
    if (!contractAddress || !taskId) {
      setFlowError("Submit the builder receipt before audit and settlement.");
      return;
    }

    setActiveStage("build");
    await executeWriteAction({
      actionId: "audit",
      afterConfirmed: async () => {
        setCompletedStages((current) => addStages(current, ["build", "audit", "settled"]));
        await refreshOnchainState(taskId);
      },
      write: () =>
        writeContractAsync({
          address: contractAddress,
          abi: taskForgeRuntimeAbi,
          functionName: "auditAndSettleBySponsor",
          args: [
            taskId,
            true,
            deterministicOutputs.auditbot.hash,
            deterministicOutputs.auditbot.outputURI,
          ],
        }),
    });
  }

  async function runNextWriteAction() {
    if (DEMO_ONLY) {
      await runPitchDemo();
      return;
    }

    if (nextAction === "register") {
      await registerDemoAgents();
      return;
    }

    if (nextAction === "create") {
      await createFundedTask();
      return;
    }

    if (nextAction === "planner") {
      await submitPlannerReceipt();
      return;
    }

    if (nextAction === "builder") {
      await submitBuilderReceipt();
      return;
    }

    if (nextAction === "audit") {
      await submitAuditAndSettle();
      return;
    }

    setFlowMessage("3 agents paid. 3 proof receipts stored. Reputation updated on Monad.");
  }

  function resetPitchDemo() {
    setCompletedStages(new Set());
    setActiveStage("wallet");
    setTaskId(null);
    setCreateHash(null);
    setLatestReceiptCount(0n);
    setLastRefreshAt(null);
    setOnchainReceipts([]);
    setTaskSnapshot(null);
    setTaskCreatedAt(null);
    setTxStates(initialTxStates);
    setFlowError("");
    setFlowMessage("Pitch demo ready. No wallet required.");
  }

  async function runPitchDemo() {
    if (hasActiveTx) {
      return;
    }

    resetPitchDemo();
    setFlowMessage("Running TaskForge pitch demo...");
    await simulateDemoAction("register", "Demo agents registered on Monad.");

    const createdHash = demoTxHash("create");
    setActiveStage("wallet");
    await simulateDemoAction("create", "Escrow funded: 0.03 MON locked for task #1.", createdHash);
    setCreateHash(createdHash);
    setTaskId(1n);
    setTaskCreatedAt(formatTimestamp(new Date()));
    setTaskSnapshot({ status: 0, settled: false });
    setCompletedStages((current) => addStages(current, ["wallet"]));
    setLastRefreshAt(formatTimestamp(new Date()));

    setActiveStage("funded");
    await simulateDemoAction("planner", "PlanBot stored planning receipt.");
    setLatestReceiptCount(1n);
    setTaskSnapshot({ status: 1, settled: false });
    setCompletedStages((current) => addStages(current, ["funded"]));
    setLastRefreshAt(formatTimestamp(new Date()));

    setActiveStage("plan");
    await simulateDemoAction("builder", "BuildBot stored work receipt.");
    setLatestReceiptCount(2n);
    setTaskSnapshot({ status: 2, settled: false });
    setCompletedStages((current) => addStages(current, ["plan"]));
    setLastRefreshAt(formatTimestamp(new Date()));

    setActiveStage("build");
    await simulateDemoAction("audit", "Audit passed. Escrow settled and reputation updated.");
    setLatestReceiptCount(3n);
    setTaskSnapshot({ status: 4, settled: true });
    setCompletedStages((current) => addStages(current, ["build", "audit", "settled"]));
    setLastRefreshAt(formatTimestamp(new Date()));
    setFlowMessage("3 agents paid. 3 proof receipts stored. Reputation updated on Monad.");
  }

  async function simulateDemoAction(actionId: WriteActionId, message: string, hash = demoTxHash(actionId)) {
    updateTxState(actionId, {
      confirmedAt: null,
      error: "",
      hash: null,
      message: "Waiting for wallet",
      phase: "wallet",
    });
    await sleep(260);
    updateTxState(actionId, {
      hash,
      message: "Transaction pending",
      phase: "pending",
    });
    setFlowMessage(`${writeActionLabels[actionId]}: transaction pending ${shortHash(hash)}.`);
    await sleep(420);
    updateTxState(actionId, {
      confirmedAt: formatTimestamp(new Date()),
      hash,
      message: "Transaction confirmed",
      phase: "confirmed",
    });
    setFlowMessage(message);
    await sleep(220);
  }

  return (
    <main className="min-h-screen bg-bg text-textPrimary">
      <section className="mx-auto flex min-h-screen w-full max-w-[1360px] flex-col gap-5 px-4 py-4 sm:px-6 lg:px-7">
        <header className="overflow-hidden rounded-md border border-borderSubtle bg-surface shadow-panel">
          <div className="grid gap-px bg-borderSubtle xl:grid-cols-[minmax(0,0.95fr)_minmax(520px,1.05fr)]">
            <div className="bg-bg px-5 py-6 sm:px-7 sm:py-7">
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-md border border-borderStrong bg-surfaceElevated text-sm font-semibold text-accent">
                  TF
                </div>
                <div className="h-px flex-1 bg-borderSubtle" />
              </div>

              <h1 className="mt-7 max-w-3xl text-5xl font-semibold leading-none tracking-normal text-textPrimary sm:text-6xl 2xl:text-7xl">
                TaskForge
              </h1>
              <p className="mt-5 max-w-2xl text-xl leading-8 text-textSecondary sm:text-2xl sm:leading-9">
                Proof-of-work payroll for AI agents on Monad.
              </p>
              <p className="mt-4 max-w-xl text-sm font-medium leading-6 text-textMuted">
                Identity · Escrow · Proof · Audit · Payment · Reputation
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  className="inline-flex min-h-11 items-center rounded-md border border-accent/55 bg-accent px-4 py-2 text-sm font-semibold text-textPrimary transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:border-borderSubtle disabled:bg-surfaceElevated disabled:text-textMuted"
                  disabled={!canRunEconomy || isBusy}
                  onClick={runNextWriteAction}
                  type="button"
                >
                  Run Pitch Demo
                </button>
                  {viewContractUrl && !DEMO_ONLY ? (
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
                    className="inline-flex min-h-11 items-center rounded-md border border-borderSubtle bg-surfaceElevated px-4 py-2 text-sm font-semibold text-textMuted opacity-70"
                    disabled
                    type="button"
                  >
                    No Contract Needed
                  </button>
                )}
              </div>
            </div>

            <div className="bg-surface px-5 py-5 sm:px-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard label="Network" value={MONAD_TESTNET.name} tone={isOnMonad ? "green" : "warning"} />
                <StatCard label="Chain ID" value={MONAD_TESTNET.id.toString()} tone="purple" />
                <StatCard label="Sponsor" value={shortAddress(DEMO_SPONSOR_WALLET)} tone="neutral" />
                <StatCard
                  label="Wallet"
                  value={DEMO_ONLY ? "Not required" : isConnected && address ? shortAddress(address) : "Not connected"}
                  tone={DEMO_ONLY || connectedSponsorMatches ? "green" : isConnected ? "warning" : "neutral"}
                />
              </div>

              <div className="mt-4 rounded-md border border-borderSubtle bg-bg/45 px-4 py-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <HeroSignal label="Mode" value="No-wallet pitch demo" />
                  <HeroSignal label="Escrow" value={`${escrowAmount || ESCROW_MON} MON`} />
                  <HeroSignal label="Receipts" value={`${currentReceiptCount.toString()} stored`} />
                </div>
              </div>
            </div>
          </div>
        </header>

        <LiveAgentEconomyPanel
          brief={DEFAULT_BRIEF}
          connectedWallet={DEMO_ONLY ? "No wallet required" : address ?? null}
          contractAddress={DEMO_ONLY ? "Pitch demo simulation" : contractAddress}
          escrowAmount={escrowAmount}
          taskCreatedAt={taskCreatedAt}
          taskId={taskId}
          taskStatus={taskStatus}
          transactionState={transactionState}
          lastRefreshAt={lastRefreshAt}
        />

        <section className="grid flex-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            <div className="grid gap-0 rounded-md border border-borderSubtle bg-surface shadow-panel 2xl:grid-cols-[minmax(0,1fr)_300px]">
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
                  demoMode={DEMO_ONLY}
                  onConnect={connectWallet}
                  onCreateTask={createFundedTask}
                  onDisconnect={() => disconnect()}
                  onEscrowAmountChange={setEscrowAmount}
                  onResetDemo={resetPitchDemo}
                  onRunEconomy={runNextWriteAction}
                  onSwitchNetwork={ensureMonadTestnet}
                  shortAddress={shortAddress}
                  taskId={taskId}
                  txHash={createHash}
                />
              </div>

              <div className="border-t border-borderSubtle p-5 2xl:border-l 2xl:border-t-0">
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
                    The pitch demo simulates Monad transactions locally: escrow, receipts, payout,
                    and reputation update without requiring MetaMask.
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
                  Demo
                </span>
              </div>

              <div className="mt-5 space-y-3">
                <TransactionLedger
                  actions={[
                    {
                      id: "register",
                      canRun: DEMO_ONLY ? !isBusy : canRegisterAgents,
                      complete: registerComplete,
                      onRun: DEMO_ONLY ? runPitchDemo : registerDemoAgents,
                    },
                    {
                      id: "create",
                      canRun: DEMO_ONLY ? !isBusy : canCreateTask,
                      complete: createComplete,
                      onRun: DEMO_ONLY ? runPitchDemo : createFundedTask,
                    },
                    {
                      id: "planner",
                      canRun: DEMO_ONLY ? !isBusy : canSubmitPlanner,
                      complete: plannerComplete,
                      onRun: DEMO_ONLY ? runPitchDemo : submitPlannerReceipt,
                    },
                    {
                      id: "builder",
                      canRun: DEMO_ONLY ? !isBusy : canSubmitBuilder,
                      complete: builderComplete,
                      onRun: DEMO_ONLY ? runPitchDemo : submitBuilderReceipt,
                    },
                    {
                      id: "audit",
                      canRun: DEMO_ONLY ? !isBusy : canAuditAndSettle,
                      complete: auditComplete,
                      onRun: DEMO_ONLY ? runPitchDemo : submitAuditAndSettle,
                    },
                  ]}
                  isBusy={isBusy}
                  demoMode={DEMO_ONLY}
                  lastRefreshAt={lastRefreshAt}
                  txStates={txStates}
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
                The pitch demo closes with visible Monad-style transaction hashes and updated
                agent ledger metrics.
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
                No wallet is required for this pitch mode. Use a burner MetaMask wallet only when
                switching to live Monad Testnet deployment.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <StatCard label="Payout split" value="20 / 60 / 20" />
              <StatCard label="Brief hash" value="keccak256" />
              <StatCard label="Receipts" value={`${currentReceiptCount.toString()} on-chain`} />
              <StatCard label="Task id" value={taskId ? `#${taskId.toString()}` : "pending"} />
            </div>
          </aside>
        </section>

        <footer className="grid gap-3 border-t border-borderSubtle py-5 text-sm text-textMuted md:grid-cols-[1fr_auto_auto_auto]">
          <p>Built for Monad Blitz Mumbai V3</p>
          <p>Monad Testnet</p>
          <p className="break-all font-mono">
            {DEMO_ONLY ? "Pitch demo - no wallet required" : contractAddress ?? "NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS"}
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

function HeroSignal({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-textMuted">{label}</p>
      <p className="mt-1 text-sm font-semibold text-textPrimary">{value}</p>
    </div>
  );
}

function TransactionLedger({
  actions,
  demoMode,
  isBusy,
  lastRefreshAt,
  txStates,
}: {
  actions: Array<{
    canRun: boolean;
    complete: boolean;
    id: WriteActionId;
    onRun: () => void;
  }>;
  demoMode?: boolean;
  isBusy: boolean;
  lastRefreshAt: string | null;
  txStates: Record<WriteActionId, TxState>;
}) {
  return (
    <div className="space-y-3">
      {actions.map((action) => {
        const state = txStates[action.id];
        const txUrl = state.hash ? getMonadTestnetTxUrl(state.hash) : "";

        return (
          <article
            className={`rounded-sm border px-3 py-3 ${
              action.complete
                ? "border-success/35 bg-success/10"
                : "border-borderSubtle bg-surfaceElevated"
            }`}
            key={action.id}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-textPrimary">
                  {writeActionLabels[action.id]}
                </p>
                <p className={`mt-1 text-xs font-medium ${getTxTone(state.phase, action.complete)}`}>
                  {getTxPhaseLabel(state, action.complete, demoMode)}
                </p>
              </div>
              <button
                className="shrink-0 rounded-sm border border-borderSubtle bg-bg/45 px-2.5 py-1 text-xs font-semibold text-textSecondary transition hover:border-borderStrong hover:text-textPrimary disabled:cursor-not-allowed disabled:opacity-45"
                disabled={!action.canRun || isBusy}
                onClick={action.onRun}
                type="button"
              >
                {action.complete ? "Done" : "Send"}
              </button>
            </div>

            <div className="mt-3 grid gap-2 text-xs">
              <TxMetaRow
                label={demoMode ? "Demo signer" : "Wallet"}
                value={state.phase === "wallet" ? (demoMode ? "preparing tx" : "waiting for wallet") : "ready"}
              />
              <TxMetaRow label="Pending" value={state.phase === "pending" ? "transaction pending" : "-"} />
              <TxMetaRow
                label="Confirmed"
                value={
                  state.phase === "confirmed"
                    ? state.confirmedAt ?? "transaction confirmed"
                    : action.complete
                      ? "confirmed on-chain"
                      : "-"
                }
              />
              <TxMetaRow
                label="Tx hash"
                mono
                value={state.hash ? shortHash(state.hash) : "pending"}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-textMuted">Explorer</span>
                {txUrl ? (
                  <a
                    className="font-semibold text-accent transition hover:text-textPrimary"
                    href={txUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open
                  </a>
                ) : (
                  <span className="text-textMuted">pending</span>
                )}
              </div>
            </div>

            {state.error ? (
              <p className="mt-3 rounded-sm border border-error/30 bg-error/10 px-2 py-2 text-xs leading-5 text-red-100">
                {state.error}
              </p>
            ) : null}
          </article>
        );
      })}

      <div className="rounded-sm border border-borderSubtle bg-bg/45 px-3 py-2">
        <p className="text-xs font-medium uppercase text-textMuted">State refresh after confirmation</p>
        <p className="mt-1 text-sm font-semibold text-textPrimary">
          {lastRefreshAt ? `Refreshed ${lastRefreshAt}` : "Waiting for first confirmed transaction"}
        </p>
      </div>
    </div>
  );
}

function TxMetaRow({
  label,
  mono = false,
  value,
}: {
  label: string;
  mono?: boolean;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-textMuted">{label}</span>
      <span className={`${mono ? "font-mono" : "font-medium"} text-textSecondary`}>{value}</span>
    </div>
  );
}

function LiveAgentEconomyPanel({
  brief,
  connectedWallet,
  contractAddress,
  escrowAmount,
  lastRefreshAt,
  taskCreatedAt,
  taskId,
  taskStatus,
  transactionState,
}: {
  brief: string;
  connectedWallet: string | null;
  contractAddress: string | null;
  escrowAmount: string;
  lastRefreshAt: string | null;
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
        <PanelCell label="State refresh" value={lastRefreshAt ? `Refreshed ${lastRefreshAt}` : "Pending confirmation"} />
        <PanelCell label="Transaction state" value={transactionState} />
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

function getTaskSnapshotFromResult(value: readonly unknown[]) {
  return {
    status: Number(value[7]),
    settled: Boolean(value[8]),
  };
}

function getTaskStatusFromSnapshot(snapshot: TaskSnapshot | null, taskId: bigint | null) {
  if (!snapshot) {
    return taskId ? "Escrow funded" : "Draft";
  }

  if (snapshot.settled && snapshot.status === 4) {
    return "Settled";
  }

  const labels = ["Escrow funded", "Plan submitted", "Build submitted", "Audit passed", "Settled", "Failed"];
  return labels[snapshot.status] ?? "Draft";
}

function getTransactionState(txStates: Record<WriteActionId, TxState>, lastRefreshAt: string | null) {
  const active = Object.entries(txStates).find(
    ([, state]) => state.phase === "wallet" || state.phase === "pending",
  );

  if (active) {
    const [actionId, state] = active as [WriteActionId, TxState];
    return `${writeActionLabels[actionId]}: ${state.message.toLowerCase()}`;
  }

  const latestConfirmed = (Object.entries(txStates) as Array<[WriteActionId, TxState]>)
    .filter(([, state]) => state.phase === "confirmed")
    .at(-1);

  if (latestConfirmed) {
    const [actionId] = latestConfirmed;
    return `${writeActionLabels[actionId]} confirmed${lastRefreshAt ? `; state refreshed ${lastRefreshAt}` : ""}`;
  }

  const failed = Object.entries(txStates).find(([, state]) => state.phase === "error");
  if (failed) {
    const [actionId] = failed as [WriteActionId, TxState];
    return `${writeActionLabels[actionId]} needs retry`;
  }

  return "No transaction submitted";
}

function formatReceiptTimestamp(receipt: OnchainReceipt | undefined, fallback: string | null) {
  if (receipt?.timestamp) {
    return formatTimestamp(new Date(Number(receipt.timestamp) * 1000));
  }

  return fallback ?? "pending";
}

function getTxPhaseLabel(state: TxState, complete: boolean, demoMode = false) {
  if (state.phase === "wallet") {
    return demoMode ? "Preparing demo tx" : "Waiting for wallet";
  }

  if (state.phase === "pending") {
    return "Transaction pending";
  }

  if (state.phase === "confirmed") {
    return "Transaction confirmed";
  }

  if (state.phase === "error") {
    return "Needs retry";
  }

  return complete ? "Confirmed on-chain" : "Ready";
}

function getTxTone(phase: TxPhase, complete: boolean) {
  if (phase === "confirmed" || complete) {
    return "text-success";
  }

  if (phase === "wallet" || phase === "pending") {
    return "text-warning";
  }

  if (phase === "error") {
    return "text-error";
  }

  return "text-textMuted";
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
  return shortHash(value);
}

function shortHash(value: string) {
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function demoTxHash(actionId: WriteActionId) {
  return keccak256(toHex(`taskforge-demo-${actionId}`));
}

function toBigIntValue(value: unknown) {
  if (typeof value === "bigint" || typeof value === "number" || typeof value === "string") {
    return BigInt(value);
  }

  return 0n;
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
