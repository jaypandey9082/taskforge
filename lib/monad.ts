import type { Chain } from "viem";

export const MONAD_TESTNET = {
  id: 10143,
  name: "Monad Testnet",
  nativeCurrency: {
    name: "MON",
    symbol: "MON",
    decimals: 18,
  },
  rpcUrl: process.env.NEXT_PUBLIC_MONAD_RPC_URL ?? "",
  explorerUrl:
    process.env.NEXT_PUBLIC_MONAD_EXPLORER_URL ??
    "https://testnet.monadvision.com",
} as const;

export const MONAD_TESTNET_CHAIN = {
  id: MONAD_TESTNET.id,
  name: MONAD_TESTNET.name,
  nativeCurrency: MONAD_TESTNET.nativeCurrency,
  rpcUrls: {
    default: {
      http: [MONAD_TESTNET.rpcUrl || "https://testnet-rpc.monad.xyz"],
    },
  },
  blockExplorers: {
    default: {
      name: "MonadVision",
      url: MONAD_TESTNET.explorerUrl,
    },
  },
  testnet: true,
} as const satisfies Chain;

export const DEMO_SPONSOR_WALLET =
  "0xFDd49725dD7Eb3A10b1Ba80d7F0f70883AEC4854" as const;

export function getMonadTestnetTxUrl(hash: string) {
  if (!MONAD_TESTNET.explorerUrl) {
    return "";
  }

  return `${MONAD_TESTNET.explorerUrl.replace(/\/$/, "")}/tx/${hash}`;
}

export function getMonadTestnetAddressUrl(address: string) {
  if (!MONAD_TESTNET.explorerUrl) {
    return "";
  }

  return `${MONAD_TESTNET.explorerUrl.replace(/\/$/, "")}/address/${address}`;
}
