"use client";

import { QueryClient } from "@tanstack/react-query";
import { injected } from "@wagmi/core";
import { http, createConfig } from "wagmi";
import { monadTestnet } from "viem/chains";
import { MONAD_TESTNET } from "@/lib/monad";

export const queryClient = new QueryClient();

export const wagmiConfig = createConfig({
  chains: [monadTestnet],
  connectors: [injected()],
  transports: {
    [monadTestnet.id]: http(MONAD_TESTNET.rpcUrl || monadTestnet.rpcUrls.default.http[0]),
  },
});
