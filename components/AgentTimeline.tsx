import { BadgeCheck, Bot, Coins, ShieldCheck, Wallet } from "lucide-react";

export type StageId = "wallet" | "funded" | "plan" | "build" | "audit" | "settled";

const stageCopy: Array<{
  id: StageId;
  label: string;
  detail: string;
  icon: typeof Wallet;
}> = [
  {
    id: "wallet",
    label: "Escrow funded",
    detail: "Task budget is locked in the TaskForge contract.",
    icon: Wallet,
  },
  {
    id: "funded",
    label: "Plan submitted",
    detail: "PlanBot anchors the planning receipt.",
    icon: Coins,
  },
  {
    id: "plan",
    label: "Build submitted",
    detail: "BuildBot anchors the work receipt.",
    icon: Bot,
  },
  {
    id: "build",
    label: "Audit passed",
    detail: "AuditBot validates the output.",
    icon: Bot,
  },
  {
    id: "audit",
    label: "Payout settled",
    detail: "Escrow is split across agents.",
    icon: ShieldCheck,
  },
  {
    id: "settled",
    label: "Reputation updated",
    detail: "Jobs, earned MON, and reputation are recorded.",
    icon: BadgeCheck,
  },
];

export function AgentTimeline({
  activeStage,
  completedStages,
}: {
  activeStage: StageId;
  completedStages: Set<StageId>;
}) {
  return (
    <div className="grid gap-2 lg:grid-cols-6">
      {stageCopy.map((stage) => {
        const Icon = stage.icon;
        const complete = completedStages.has(stage.id);
        const active = activeStage === stage.id;

        return (
          <article
            className={`min-h-[162px] rounded-md border p-4 transition ${
              active
                ? "border-accent/70 bg-accentSoft"
                : complete
                  ? "border-success/40 bg-success/10"
                  : "border-borderSubtle bg-surface"
            }`}
            key={stage.id}
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className={`flex size-9 items-center justify-center rounded-sm border ${
                  complete
                    ? "border-success/30 bg-success/10 text-success"
                    : active
                      ? "border-accent/40 bg-accentSoft text-accent"
                      : "border-borderSubtle bg-surfaceElevated text-textMuted"
                }`}
              >
                <Icon size={17} />
              </span>
              <span
                className={`rounded-sm border px-2 py-1 text-xs font-medium ${
                  complete
                    ? "border-success/35 bg-success/10 text-success"
                    : active
                      ? "border-accent/35 bg-accentSoft text-accent"
                      : "border-borderSubtle text-textMuted"
                }`}
              >
                {complete ? "Complete" : active ? "Active" : "Queued"}
              </span>
            </div>
            <h3 className="mt-5 text-base font-semibold text-textPrimary">{stage.label}</h3>
            <p className="mt-2 text-sm leading-6 text-textMuted">{stage.detail}</p>
          </article>
        );
      })}
    </div>
  );
}
