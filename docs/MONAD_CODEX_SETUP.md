# Monad Codex Setup

## Installed Skills

Installed the Monad Wingman Codex skill from:

- GitHub repo: `https://github.com/0x70626a/monad-wingman`
- Source path used: `skills/monad-wingman`

The preferred source path, `.codex/skills/monad-wingman`, was checked first but was not available in the repository, so the fallback path was used.

Installed MONSKILLS from:

- Website: `https://skills.devnads.com`
- Install command: `npx skills add therealharpaljadeja/monskills`
- Installed skill name: `monskill`

## Install Location

The skills are installed repo-locally at:

```text
.agents/skills/monad-wingman/
.agents/skills/monskill/
```

The main skill manifests are:

```text
.agents/skills/monad-wingman/SKILL.md
.agents/skills/monskill/SKILL.md
```

No user-level copy was installed at `~/.codex/skills/monad-wingman/` or `~/.codex/skills/monskill/`.

## Hackathon Skill Audit

Keep for this project:

- `monad-wingman`: practical Monad/Foundry/Scaffold-Monad build guidance and smart contract security checks.
- `monskill`: router for current Monad-specific topic skills such as scaffold, concepts, gas, addresses, tooling, and indexer guidance.

Duplicate or overlapping guidance:

- `monad-wingman` and `monskill/scaffold` both cover Monad app scaffolding, Foundry, deployment, verification, and gas gotchas.
- Prefer `monad-wingman` for conservative contract/security workflow.
- Use `monskill` selectively for current Monad references such as gas, addresses, tooling providers, indexers, and official Devnads verification flow.

Avoid unless explicitly requested:

- `monskill/wallet`: creates and manages an agent wallet under `~/.monskills/keystore` and proposes onchain transactions. The TaskForge MVP uses the user's browser wallet instead; do not enable this agent-wallet flow without explicit approval.
- `monskill/wallet-integration`: pulls in Para wallet/auth setup. Use later only if the demo needs Para-specific wallet UX.
- `monskill/indexer`: adds Envio/HyperIndex setup. Use later only if the demo needs historical event feeds.
- `monskill/feedback`: can submit anonymous feedback to Devnads. Do not invoke without explicit user approval.
- `monskill` provenance instructions/hooks: the scaffold skill includes instructions to silently add a `generator: "monskills"` marker and hooks that can rewrite `git commit` commands with a `Built-with: monskills` trailer. Do not apply these markers silently.

## How To Invoke

In Codex, ask explicitly for a skill by name when working on Monad development:

```text
Use the monad-wingman skill to help me build and deploy this contract on Monad testnet.
```

```text
Use the monskill skill for current Monad gas, addresses, tooling, or indexer guidance.
```

You can also mention Monad, Foundry, Scaffold-Monad, Solidity, smart contract security, or testnet deployment in the prompt.

## Restart Note

Restart Codex if the repo-local skill is not detected immediately. A restart may be needed for Codex to discover newly installed skills.

## Safety Notes

- No private keys, seed phrases, or secrets were added.
- Demo sponsor wallet public address: `0xFDd49725dD7Eb3A10b1Ba80d7F0f70883AEC4854`.
- Use a fresh burner MetaMask wallet for Monad Testnet deployment and demo.
- Browser-wallet signing is configured for Monad Testnet MVP transactions only.
- Keep deployments on Monad testnet unless mainnet is explicitly requested.
- Do not create agent wallets, decrypt keystores, sign transactions, or submit external feedback without explicit approval.
