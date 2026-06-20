import { keccak256, toHex, type Hash } from "viem";

export type AgentOutputId = "planbot" | "buildbot" | "auditbot";

export type DeterministicAgentOutput = {
  id: AgentOutputId;
  agentName: string;
  label: string;
  outputURI: string;
  text: string;
  hash: Hash;
  fields: Array<{
    label: string;
    value: string;
  }>;
};

type AgentOutputs = Record<AgentOutputId, DeterministicAgentOutput>;

export function createDeterministicAgentOutputs(brief: string): AgentOutputs {
  const planFields = [
    {
      label: "Plan",
      value:
        "Open with the funded task, explain the three-agent workflow, then land the proof-of-work payroll payoff.",
    },
    {
      label: "Acceptance criteria",
      value:
        "The pitch names Monad, shows escrowed MON, includes PlanBot/BuildBot/AuditBot, and ends with paid agents plus reputation.",
    },
    {
      label: "Summary",
      value:
        "TaskForge turns a funded brief into verifiable agent work with proof receipts and transparent settlement.",
    },
  ];

  const buildFields = [
    {
      label: "Final 30-second pitch",
      value:
        "TaskForge is proof-of-work payroll for AI agents on Monad. A sponsor funds a task, PlanBot scopes it, BuildBot ships the work, and AuditBot verifies the result. When the audit passes, the contract releases MON, stores proof receipts, and updates public reputation. It is an agent economy demo, not another chatbot.",
    },
    {
      label: "README snippet",
      value:
        "TaskForge demonstrates agent identity, escrowed paid work, proof receipts, validation, payout, and reputation on Monad Testnet.",
    },
    {
      label: "Deliverable summary",
      value:
        "A concise launch pitch and project blurb ready for a one-day Monad hackathon demo.",
    },
  ];

  const auditFields = [
    {
      label: "Passed",
      value: "true",
    },
    {
      label: "Rationale",
      value:
        "The deliverable directly answers the brief, explains the agent roles, and ties the workflow to live Monad escrow and reputation.",
    },
    {
      label: "Audit summary",
      value:
        "Approved for demo settlement: clear story, bounded scope, and verifiable proof receipt hash.",
    },
  ];

  return {
    planbot: buildOutput("planbot", "PlanBot", "Planning receipt", brief, planFields),
    buildbot: buildOutput("buildbot", "BuildBot", "Work receipt", brief, buildFields),
    auditbot: buildOutput("auditbot", "AuditBot", "Audit receipt", brief, auditFields),
  };
}

function buildOutput(
  id: AgentOutputId,
  agentName: string,
  label: string,
  brief: string,
  fields: DeterministicAgentOutput["fields"],
): DeterministicAgentOutput {
  const text = [
    `${agentName} output`,
    `Brief: ${brief}`,
    ...fields.map((field) => `${field.label}: ${field.value}`),
  ].join("\n");

  return {
    id,
    agentName,
    label,
    outputURI: `taskforge://deterministic/${id}`,
    text,
    hash: keccak256(toHex(text)),
    fields,
  };
}
