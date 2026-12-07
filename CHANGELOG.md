# Changelog

## [Unreleased]

### Added

- **Altana domain** (`@altananetwork/sdk`) — Celo mainnet only, reusing the existing `CELO_PRIVATE_KEY` as the Altana admin signer (no separate key). Read-only `client.altana` service: `getBalances`, `getHoldings`, `getFeeCurrencies`, `getActiveKeys`, `verifySessionKey`, `getAgentIdentity`.
  - MCP tools: `get_altana_balances`, `get_altana_holdings`, `get_altana_fee_currencies`, `verify_altana_session`, `get_altana_agent_identity` (reads), and `execute_altana_admin`, `grant_altana_session`, `execute_altana_session`, `revoke_altana_session`, `register_altana_agent_identity`, `pay_altana_x402` (writes — interfaces only; the runtime, e.g. `celina-mcp`, sources the signer and holds any granted session).
  - New `ALTANA_SESSION` tool env requirement and `altanaSessionToolsEnabled` filter option, mirroring `SELF_SESSION`.
  - `./x402-merchant` subpath export (`createCelinaX402Merchant`): a Celo-mainnet preset over `@altananetwork/x402-server`'s sell-side `createX402Merchant`, for guarding a developer's own paid HTTP routes.
  - Scope: no ERC-8183 (hire/escrow) — that stack is BNB Chain only, not deployed on Celo.

## 0.15.0

- **`createAAClient({ attributionTags })`** — optional tags applied in `sendPreparedFlow` via `appendCelinaCalldataTag` (same dual legacy + ERC-8021 format as `prepare*`). Omit for pass-through; `[]` still applies platform-only Celina dual tags.
- Docs: Account Abstraction, configuration, and prepared-flow guides updated for AA attribution.

## 0.14.0

- **`createAAClient`** — ERC-4337 Simple Smart Account (EntryPoint 0.7) with app-owned gas sponsorship (`GasSponsorshipService`, v1 Pimlico). `sendPreparedFlow` / `deriveSmartAccountAddress`.
- **Prepared flows** — `PreparedFlow` / `SerializedPreparedFlow` use `chainId: 42220` (`celo.id`) instead of `network: "mainnet"`.
- MCP remains EOA/`CELO_PRIVATE_KEY` for `execute_*`; no Celina-hosted sponsorship API keys.
