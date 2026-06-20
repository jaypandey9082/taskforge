import { ArrowUpRight } from "lucide-react";
import type { Hash } from "viem";
import { getMonadTestnetTxUrl } from "@/lib/monad";

export function TxChip({
  hash,
  label,
  value,
}: {
  hash: Hash | null;
  label: string;
  value: string;
}) {
  const content = (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="font-medium text-textPrimary">{label}</p>
        <p className="mt-1 text-sm text-textSecondary">{value}</p>
        <p className="mt-2 font-mono text-xs text-textMuted">
          {hash ? `${hash.slice(0, 10)}...${hash.slice(-6)}` : "waiting for tx"}
        </p>
      </div>
      <ArrowUpRight className="mt-1 text-textMuted" size={16} />
    </div>
  );

  if (!hash) {
    return (
      <div className="rounded-md border border-borderSubtle bg-surfaceElevated p-4 opacity-75">
        {content}
      </div>
    );
  }

  return (
    <a
      className="group block rounded-md border border-success/35 bg-success/10 p-4 transition hover:border-success/60"
      href={getMonadTestnetTxUrl(hash)}
      rel="noreferrer"
      target="_blank"
    >
      {content}
    </a>
  );
}
