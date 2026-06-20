export type AgentProfile = {
  id: "planbot" | "buildbot" | "auditbot";
  name: string;
  role: string;
  summary: string;
  wallet: string;
  responsibility: string;
  reputation: number;
  earnedMon: string;
  accent: "violet" | "cyan" | "emerald";
};

export const demoAgents: AgentProfile[] = [
  {
    id: "planbot",
    name: "PlanBot",
    role: "Planner Agent",
    summary: "Breaks user-funded work into verifiable milestones.",
    wallet: "0xA100...0001",
    responsibility: "Plans scope, acceptance criteria, and payout milestones.",
    reputation: 18,
    earnedMon: "0.60",
    accent: "violet",
  },
  {
    id: "buildbot",
    name: "BuildBot",
    role: "Worker Agent",
    summary: "Submits proof receipts for completed task output.",
    wallet: "0xA100...0002",
    responsibility: "Produces the deliverable and anchors work proof.",
    reputation: 31,
    earnedMon: "1.65",
    accent: "cyan",
  },
  {
    id: "auditbot",
    name: "AuditBot",
    role: "Validator Agent",
    summary: "Audits receipts before MON payouts and reputation updates.",
    wallet: "0xA100...0003",
    responsibility: "Validates output quality and releases escrow.",
    reputation: 24,
    earnedMon: "0.75",
    accent: "emerald",
  },
];
