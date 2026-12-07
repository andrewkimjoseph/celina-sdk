/**
 * Altana x402 sell-side merchant — Celo mainnet only.
 *
 * `createX402Merchant` guards an HTTP route the *developer's own server*
 * owns: it needs a live `Request` object, so unlike every other Altana
 * capability in this SDK it cannot be an MCP tool call (there is nothing for
 * an agent to invoke — the agent is the buyer, calling `pay_altana_x402`
 * against a route built with this, not the other way around).
 *
 * This is a thin preset over `@altananetwork/x402-server`'s own
 * `createX402Merchant`: Celo mainnet (chain id 42220), its three x402-ready
 * stablecoins (USDC, USD₮, USA₮, all eip3009), and Celo's hosted facilitator
 * URL, so a consuming app only has to supply `payTo`, `price`, and a funded
 * `facilitator` signer (or a facilitator API key to settle via the hosted
 * service instead of its own key).
 *
 * Does not import `createCelinaClient`, citizen-sdk, or AgentKarma — safe to
 * bundle into a server handler without pulling in the rest of the SDK.
 */
import { celo } from "viem/chains";
import {
  CELO_FACILITATOR_URL,
  createX402Merchant,
  USAT_CELO,
  USDC_CELO,
  USDT_CELO,
  type MerchantOptions,
  type RailConfig,
} from "@altananetwork/x402-server";

export {
  CELO_FACILITATOR_URL,
  USAT_CELO,
  USDC_CELO,
  USDT_CELO,
};
export type { MerchantClients, MerchantConfig, PaymentReceipt, RailConfig } from "@altananetwork/x402-server";

/** Which of Celo's x402-ready stablecoins to accept. Default: all three. */
export type CelinaX402Token = "USDC" | "USDT" | "USAT";

const CELO_X402_TOKENS: Record<CelinaX402Token, RailConfig> = {
  USDC: { rail: "eip3009", token: USDC_CELO },
  USDT: { rail: "eip3009", token: USDT_CELO },
  USAT: { rail: "eip3009", token: USAT_CELO },
};

export type CreateCelinaX402MerchantOptions = Omit<
  MerchantOptions,
  "chainId" | "rails" | "chain"
> & {
  /** Which stablecoins to accept. Default: USDC, USDT, and USAT (all eip3009). */
  tokens?: CelinaX402Token[];
  /**
   * Settle via Celo's own hosted facilitator (`api.x402.celo.org`) instead of
   * broadcasting from `facilitator`'s own key. Needs an API key from
   * https://x402.celo.org.
   */
  useHostedFacilitator?: boolean;
  /** `X-API-Key` for the hosted facilitator. Required when `useHostedFacilitator` is true. */
  facilitatorApiKey?: string;
};

/**
 * Preset `createX402Merchant` for Celo mainnet. Put `requirePayment` (or
 * `guard`) in front of any paid route; buyers pay with Altana's
 * `fetchWithX402` (and anything else speaking the x402/B402 v2 wire).
 */
export function createCelinaX402Merchant(opts: CreateCelinaX402MerchantOptions) {
  const selected = opts.tokens?.length ? opts.tokens : (["USDC", "USDT", "USAT"] as const);
  const rails = selected.map((token) => CELO_X402_TOKENS[token]);

  const { tokens: _tokens, useHostedFacilitator, facilitatorApiKey, ...rest } = opts;

  return createX402Merchant({
    ...rest,
    chainId: celo.id,
    chain: celo,
    rails,
    facilitatorService: useHostedFacilitator
      ? { url: CELO_FACILITATOR_URL, apiKey: facilitatorApiKey }
      : opts.facilitatorService,
  });
}
