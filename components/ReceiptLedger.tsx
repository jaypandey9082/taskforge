import type { StageId } from "@/components/AgentTimeline";
import type { DeterministicAgentOutput } from "@/lib/demoOutputs";
import { getMonadTestnetTxUrl } from "@/lib/monad";

export type ReceiptLedgerRow = {
  complete: boolean;
  output: DeterministicAgentOutput;
  timestamp: string;
  txHash: string | null;
};

export function ReceiptLedger({
  completedStages,
  outputs,
  receipts,
}: {
  completedStages: Set<StageId>;
  outputs: {
    planbot: DeterministicAgentOutput;
    buildbot: DeterministicAgentOutput;
    auditbot: DeterministicAgentOutput;
  };
  receipts?: ReceiptLedgerRow[];
}) {
  const rows =
    receipts ??
    [
      { complete: completedStages.has("funded"), output: outputs.planbot, timestamp: "pending", txHash: null },
      { complete: completedStages.has("plan"), output: outputs.buildbot, timestamp: "pending", txHash: null },
      { complete: completedStages.has("build"), output: outputs.auditbot, timestamp: "pending", txHash: null },
    ];

  return (
    <section className="rounded-md border border-borderSubtle bg-surface shadow-panel">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-borderSubtle px-5 py-4">
        <div>
          <p className="text-xs font-medium uppercase text-textMuted">Proof receipt ledger</p>
          <h2 className="mt-1 text-xl font-semibold text-textPrimary">Deterministic agent outputs</h2>
        </div>
        <p className="text-sm text-textMuted">Readable work, hashed proof, on-chain settlement.</p>
      </div>

      <div className="divide-y divide-borderSubtle">
        {rows.map((row) => (
          <ReceiptRow key={row.output.id} row={row} />
        ))}
      </div>
    </section>
  );
}

function ReceiptRow({ row }: { row: ReceiptLedgerRow }) {
  const summary =
    row.output.fields.find((field) => /summary/i.test(field.label))?.value ??
    row.output.fields[0]?.value ??
    "Deterministic output ready for proof submission.";
  const txUrl = row.txHash ? getMonadTestnetTxUrl(row.txHash) : "";

  return (
    <article className={`${row.complete ? "bg-success/5" : "bg-transparent"} px-5 py-4`}>
      <div className="grid gap-4 lg:grid-cols-[155px_minmax(0,1fr)_210px_190px]">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase text-textMuted">Receipt role</p>
          <h3 className="mt-1 text-lg font-semibold text-textPrimary">{row.output.agentName}</h3>
          <p className="mt-1 text-sm text-textMuted">{row.output.label}</p>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium uppercase text-textMuted">Output summary</p>
          <p className="mt-1 text-sm leading-6 text-textSecondary">{summary}</p>
          <p className="mt-3 text-xs font-medium uppercase text-textMuted">Output hash</p>
          <p className="mt-1 break-all font-mono text-xs text-textSecondary">
            {row.output.hash}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium uppercase text-textMuted">Timestamp</p>
          <p className="mt-1 text-sm font-semibold text-textPrimary">{row.timestamp}</p>
          <p className="mt-4 text-xs font-medium uppercase text-textMuted">Tx hash</p>
          <p className="mt-1 break-all font-mono text-xs text-textSecondary">
            {row.txHash ? `${row.txHash.slice(0, 10)}...${row.txHash.slice(-8)}` : "pending"}
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 lg:items-end">
          <div className="w-full rounded-sm border border-borderSubtle bg-surfaceElevated px-3 py-2">
            <p className="text-xs font-medium uppercase text-textMuted">Receipt state</p>
            <p
              className={`mt-1 text-sm font-semibold ${
                row.complete ? "text-success" : "text-textSecondary"
              }`}
            >
              {row.complete ? "Stored on Monad" : "Ready to submit"}
            </p>
          </div>
          {txUrl ? (
            <a
              className="text-sm font-semibold text-accent transition hover:text-textPrimary"
              href={txUrl}
              rel="noreferrer"
              target="_blank"
            >
              Explorer link
            </a>
          ) : (
            <span className="text-sm font-medium text-textMuted">Explorer link pending</span>
          )}
        </div>
      </div>
    </article>
  );
}
