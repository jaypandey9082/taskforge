"use client";

import { QueryClient } from "@tanstack/react-query";
import { injected } from "@wagmi/core";
import { http, createConfig } from "wagmi";
import { MONAD_TESTNET_CHAIN } from "@/lib/monad";

export const queryClient = new QueryClient();

export const wagmiConfig = createConfig({
  chains: [MONAD_TESTNET_CHAIN],
  connectors: [injected()],
  transports: {
    [MONAD_TESTNET_CHAIN.id]: http(MONAD_TESTNET_CHAIN.rpcUrls.default.http[0]),
  },
});
