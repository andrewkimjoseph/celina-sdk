/**
 * Altana (@altananetwork/sdk) config for Celina — Celo mainnet only.
 *
 * Altana is a parallel, relay-sponsored execution path (ERC-7702 smart
 * accounts, scoped sessions with on-chain spend caps, ERC-8004 agent
 * identity, x402 payments) alongside Celina's own native Celo wallet/signing.
 * It is additive, not a replacement: Celina's own ERC-8021 attribution
 * (`celina-tag.ts`) and native send/execute flows are untouched.
 *
 * Scope intentionally excludes ERC-8183 (hire/escrow): that job-escrow
 * kernel, its `$U` token, and dispute policy are deployed on BNB Chain only,
 * not Celo (see Altana's own `erc8004.ts` header).
 */
import { CELO, ERC8004_ADDRESSES, erc8004Registry } from "@altananetwork/sdk";

export { CELO as ALTANA_CELO, ERC8004_ADDRESSES, erc8004Registry };

/** Default ERC-8021 attribution code Celina's Altana client sends. */
export const DEFAULT_ALTANA_APP_CODE = "celina";

/** Optional config accepted by `AltanaService` (mirrors `AgentKarmaServiceConfig`'s shape). */
export interface AltanaServiceConfig {
  /**
   * Your own ERC-8021 attribution code(s), appended after Altana's own tag.
   * Defaults to `"celina"`, then the `ALTANA_APP_CODE` env var, then
   * Altana's bare default. Pass `false` for no app code (still tagged
   * `altana` alone) — use `attribution: false` on the client only if you
   * want no tag at all, which this module does not expose.
   */
  appCode?: string | readonly string[];
}

/**
 * Resolve the ERC-8021 `appCode` Celina's Altana client sends.
 *
 * Precedence: explicit `opts.appCode` > `ALTANA_APP_CODE` env var >
 * `"celina"`. This only selects Celina's own code; Altana's SDK always
 * prepends its own `altana` code ahead of it.
 */
export function resolveAltanaAppCode(
  opts?: AltanaServiceConfig,
): string | readonly string[] {
  if (opts?.appCode !== undefined) {
    return opts.appCode;
  }
  const envCode =
    typeof process !== "undefined" ? process.env.ALTANA_APP_CODE : undefined;
  if (envCode) {
    return envCode;
  }
  return DEFAULT_ALTANA_APP_CODE;
}
