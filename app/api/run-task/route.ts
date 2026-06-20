import { NextResponse } from "next/server";
import { createDeterministicAgentOutputs } from "@/lib/demoOutputs";

const DEFAULT_BRIEF =
  "Create a 30-second launch pitch for a Monad agent economy app.";

export async function GET() {
  return NextResponse.json({
    mode: "deterministic",
    brief: DEFAULT_BRIEF,
    outputs: createDeterministicAgentOutputs(DEFAULT_BRIEF),
  });
}
