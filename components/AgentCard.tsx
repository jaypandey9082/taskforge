import { formatEther } from "viem";
import type { AgentProfile } from "@/lib/agents";

export type AgentCardStats = {
  active?: boolean;
  jobsCompleted: bigint;
  reputation: bigint;
  totalEarned: bigint;
};

export function AgentCard({
  addressLabel,
  agent,
  latestProofHash,
  payout,
  share,
  stats,
}: {
  addressLabel: string;
  agent: AgentProfile;
  latestProofHash: string | null;
  payout: string;
  share: string;
  stats: AgentCardStats;
}) {
  return (
    <article className="rounded-md border border-borderSubtle bg-surface p-4 shadow-panel">
      <div className="flex items-start justify-between gap-3 border-b border-borderSubtle pb-4">
        <div>
          <p className="text-xs font-medium uppercase text-textMuted">{agent.role}</p>
          <h3 className="mt-1 text-xl font-semibold text-textPrimary">{agent.name}</h3>
        </div>
        <span
          className={`rounded-sm border px-2 py-1 text-xs font-medium ${
            stats.active
              ? "border-success/35 bg-success/10 text-success"
              : "border-borderSubtle bg-surfaceElevated text-textMuted"
          }`}
        >
          {stats.active ? "Active" : "Inactive"}
        </span>
      </div>

      <p className="mt-4 min-h-[48px] text-sm leading-6 text-textSecondary">
        {agent.responsibility}
      </p>
      <div className="mt-4 grid gap-3">
        <div>
          <p className="text-xs font-medium uppercase text-textMuted">Wallet</p>
          <p className="mt-1 font-mono text-xs text-textSecondary">{addressLabel}</p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase text-textMuted">Latest proof hash</p>
          <p className="mt-1 break-all font-mono text-xs text-textSecondary">
            {latestProofHash ?? "pending receipt"}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-2 text-sm">
        <Metric label="Jobs" value={stats.jobsCompleted.toString()} />
        <Metric label="Rep" value={stats.reputation.toString()} />
        <Metric label="Earned" value={`${trimMon(stats.totalEarned)} MON`} />
      </dl>
      <div className="mt-4 flex items-center justify-between rounded-sm border border-borderSubtle bg-surfaceElevated px-3 py-2">
        <span className="text-xs font-medium uppercase text-textMuted">Settlement share</span>
        <span className="text-sm font-semibold text-textPrimary">
          {share} / {payout}
        </span>
      </div>
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm border border-borderSubtle bg-bg/35 px-3 py-2">
      <dt className="text-xs font-medium uppercase text-textMuted">{label}</dt>
      <dd className="mt-1 truncate font-semibold text-textPrimary">{value}</dd>
    </div>
  );
}

function trimMon(value: bigint) {
  const formatted = formatEther(value);
  return formatted.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
}
