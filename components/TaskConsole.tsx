import { CircleAlert, CircleDot, Loader2, Play, RotateCcw, Wallet } from "lucide-react";
import type { ReactNode } from "react";

export function TaskConsole({
  activeStage,
  brief,
  canCreateTask,
  canRunEconomy,
  connectedSponsorMatches,
  demoSponsorWallet,
  escrowAmount,
  flowError,
  demoMode = false,
  isBusy,
  isConfigured,
  isConnected,
  isConnecting,
  isOnMonad,
  isSwitching,
  isWriting,
  onConnect,
  onCreateTask,
  onDisconnect,
  onEscrowAmountChange,
  onResetDemo,
  onRunEconomy,
  onSwitchNetwork,
  shortAddress,
  taskId,
  txHash,
}: {
  activeStage: string;
  brief: string;
  canCreateTask: boolean;
  canRunEconomy: boolean;
  connectedSponsorMatches: boolean;
  demoSponsorWallet: string;
  escrowAmount: string;
  flowError: string;
  demoMode?: boolean;
  isBusy: boolean;
  isConfigured: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  isOnMonad: boolean;
  isSwitching: boolean;
  isWriting: boolean;
  onConnect: () => void;
  onCreateTask: () => void;
  onDisconnect: () => void;
  onEscrowAmountChange: (value: string) => void;
  onResetDemo?: () => void;
  onRunEconomy: () => void;
  onSwitchNetwork: () => void;
  shortAddress: (value: string) => string;
  taskId: bigint | null;
  txHash: string | null;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase text-textMuted">Task Creator</p>
          <h2 className="mt-2 max-w-2xl text-2xl font-semibold leading-tight text-textPrimary sm:text-3xl">
            Create the funded task that starts the agent economy.
          </h2>
        </div>
        <div
          className={`rounded-sm border px-3 py-2 text-xs font-medium ${
            isConnected && isOnMonad
              ? "border-success/35 bg-success/10 text-success"
              : demoMode
                ? "border-success/35 bg-success/10 text-success"
                : "border-warning/35 bg-warning/10 text-warning"
          }`}
        >
          {demoMode
            ? "Pitch demo ready"
            : isConnected && isOnMonad
              ? "Ready on chain 10143"
              : "Wallet setup required"}
        </div>
      </div>

      <div className="mt-5 grid gap-4 rounded-md border border-borderSubtle bg-bg/45 p-4 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          <label className="text-xs font-medium uppercase text-textMuted" htmlFor="task-brief">
            Prefilled task brief
          </label>
          <textarea
            className="mt-3 min-h-[96px] w-full resize-none rounded-md border border-borderSubtle bg-surface px-3 py-3 text-sm leading-6 text-textSecondary outline-none transition focus:border-accent/55"
            id="task-brief"
            readOnly
            value={brief}
          />
        </div>

        <div>
          <label className="text-xs font-medium uppercase text-textMuted" htmlFor="escrow-amount">
            Escrow amount
          </label>
          <div className="mt-3 flex rounded-md border border-borderSubtle bg-surface focus-within:border-accent/55">
            <input
              className="min-w-0 flex-1 bg-transparent px-3 py-3 text-base font-semibold text-textPrimary outline-none"
              id="escrow-amount"
              inputMode="decimal"
              onChange={(event) => onEscrowAmountChange(event.target.value)}
              value={escrowAmount}
            />
            <span className="border-l border-borderSubtle px-3 py-3 text-sm font-medium text-textMuted">
              MON
            </span>
          </div>
          <p className="mt-3 text-sm leading-6 text-textMuted">
            Default is sized for a one-day testnet demo.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {demoMode ? (
          <>
            <ActionButton
              disabled={!canRunEconomy || isBusy}
              icon={Play}
              loading={isBusy}
              onClick={onRunEconomy}
            >
              {isBusy ? "Running Demo" : "Run Pitch Demo"}
            </ActionButton>
            <ActionButton
              disabled={isBusy}
              icon={RotateCcw}
              onClick={() => onResetDemo?.()}
              variant="secondary"
            >
              Reset Demo
            </ActionButton>
          </>
        ) : !isConnected ? (
          <ActionButton disabled={isBusy} icon={Wallet} loading={isConnecting} onClick={onConnect}>
            {isConnecting ? "Connecting" : "Connect MetaMask"}
          </ActionButton>
        ) : (
          <ActionButton disabled={isBusy} icon={Wallet} onClick={onDisconnect} variant="secondary">
            Disconnect
          </ActionButton>
        )}

        {!demoMode && isConnected && !isOnMonad ? (
          <ActionButton
            disabled={isBusy}
            icon={CircleDot}
            loading={isSwitching}
            onClick={onSwitchNetwork}
          >
            {isSwitching ? "Switching" : "Switch to Monad Testnet"}
          </ActionButton>
        ) : null}

        {!demoMode ? (
          <>
            <ActionButton
              disabled={!canCreateTask || isBusy}
              icon={CircleDot}
              loading={isWriting && activeStage === "funded"}
              onClick={onCreateTask}
            >
              {isWriting && !taskId ? "Funding" : "Create Funded Task"}
            </ActionButton>

            <ActionButton
              disabled={!canRunEconomy || isBusy}
              icon={Play}
              loading={isWriting && activeStage !== "funded"}
              onClick={onRunEconomy}
            >
              {isWriting && taskId ? "Running" : "Run Agent Economy"}
            </ActionButton>
          </>
        ) : null}
      </div>

      <div className="mt-4 rounded-md border border-borderSubtle bg-surfaceElevated px-4 py-3">
        <p className="text-xs font-medium uppercase text-textMuted">
          {demoMode ? "Demo escrow transaction hash" : "Create transaction hash"}
        </p>
        <p className="mt-2 break-all font-mono text-xs text-textSecondary">
          {txHash ? shortAddress(txHash) : demoMode ? "click Run Pitch Demo" : "pending funded-task transaction"}
        </p>
      </div>

      {!isConfigured ? (
        demoMode ? null : (
          <Notice tone="warning">
            Configure `NEXT_PUBLIC_TASKFORGE_CONTRACT_ADDRESS` after deploying TaskForge to Monad
            Testnet. Agent demo addresses are public constants.
          </Notice>
        )
      ) : null}

      {!demoMode && isConnected && !connectedSponsorMatches ? (
        <Notice>
          Connected wallet differs from the demo sponsor placeholder{" "}
          {shortAddress(demoSponsorWallet)}. Use the fresh burner MetaMask sponsor wallet for
          the clean hackathon demo.
        </Notice>
      ) : null}

      {flowError ? <Notice tone="error">{flowError}</Notice> : null}
    </div>
  );
}

function ActionButton({
  children,
  disabled,
  icon: Icon,
  loading = false,
  onClick,
  variant = "primary",
}: {
  children: ReactNode;
  disabled?: boolean;
  icon: typeof Wallet;
  loading?: boolean;
  onClick: () => void;
  variant?: "primary" | "secondary";
}) {
  const classes =
    variant === "primary"
      ? "border-accent/55 bg-accent text-textPrimary hover:bg-accent/90"
      : "border-borderSubtle bg-surfaceElevated text-textSecondary hover:border-borderStrong hover:text-textPrimary";

  return (
    <button
      className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${classes}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {loading ? <Loader2 className="animate-spin" size={16} /> : <Icon size={16} />}
      {children}
    </button>
  );
}

function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warning" | "error";
}) {
  const classes =
    tone === "error"
      ? "border-error/35 bg-error/10 text-red-100"
      : tone === "warning"
        ? "border-warning/35 bg-warning/10 text-amber-100"
        : "border-accent/35 bg-accentSoft text-textSecondary";

  return (
    <div className={`mt-5 flex gap-3 rounded-md border p-4 text-sm ${classes}`}>
      <CircleAlert className="mt-0.5 shrink-0" size={18} />
      <p>{children}</p>
    </div>
  );
}
