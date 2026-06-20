"use client";

import { Providers } from "@/app/providers";
import { MvpAgentEconomy } from "@/components/MvpAgentEconomy";

export function TaskForgeApp() {
  return (
    <Providers>
      <MvpAgentEconomy />
    </Providers>
  );
}
