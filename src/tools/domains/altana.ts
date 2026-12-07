/**
 * Altana (@altananetwork/sdk) tools — Celo mainnet only.
 *
 * A parallel, relay-sponsored execution path alongside Celina's own native
 * Celo wallet/signing: smart-account wallets (EIP-7702, same address as the
 * admin signer), scoped sessions with on-chain spend caps, ERC-8004 agent
 * identity, and x402 payments. The admin signer reuses `CELO_PRIVATE_KEY` —
 * no separate Altana key. ERC-8183 (hire/escrow) is out of scope: that stack
 * is BNB Chain only, not deployed on Celo.
 *
 * Reads call `runtime.celina.altana.*` directly (no signer needed). Writes
 * call `runtime.executors?.altana.*` — the runtime sources the admin key and
 * holds any granted session; celina-sdk never stores a session's private key.
 */
import { z } from "zod";
import {
  addressSchema,
  optionalBooleanSchema,
  optionalHexKeySchema,
  optionalStringSchema,
  optionalWalletAddressSchema,
  positiveIntSchema,
  requiredWalletAddressSchema,
} from "../schemas/common.js";
import type { ToolDefinition } from "../types.js";
import { resolveWalletFromRuntime } from "../utils/wallet.js";

const readOnly = {
  readOnlyHint: true,
  idempotentHint: true,
} as const;

const SPEND_PERIODS = ["minute", "hour", "day", "week", "month", "year"] as const;

const altanaCallSchema = z.object({
  to: addressSchema,
  data: optionalHexKeySchema,
  value: optionalStringSchema.describe("Decimal string, wei. Omit for 0."),
});

const altanaCallsSchema = z
  .array(altanaCallSchema)
  .min(1)
  .describe("Calls to run from the wallet via Altana's relay.");

const altanaFeeTokenSchema = z
  .union([addressSchema, z.array(addressSchema)])
  .optional()
  .describe(
    "One token to force, or a list to pay with the first the relay accepts and the wallet holds. Omit to let the relay choose.",
  );

const altanaCallPermissionSchema = z.object({
  to: addressSchema.optional(),
  signature: z.string().optional(),
});

const altanaSpendPermissionSchema = z.object({
  limit: z
    .string()
    .describe("Decimal string, in the token's smallest unit (mind decimals)."),
  period: z.enum(SPEND_PERIODS),
  token: addressSchema
    .optional()
    .describe("Omit for the native CELO spend cap."),
});

export const altanaToolDefinitions: ToolDefinition[] = [
  {
    name: "get_altana_balances",
    description:
      "Read native CELO and optional ERC-20 balances for a wallet via Altana (plain read, no relay, no signer — works for any address, including an Altana smart-account wallet that has never executed). Celo mainnet only. Omit address to use the session wallet when CELO_PRIVATE_KEY is set.",
    inputSchema: z.object({
      address: optionalWalletAddressSchema,
      tokens: z.array(addressSchema).optional(),
    }),
    families: ["read"],
    surfaces: ["mcp"],
    mcp: { title: "Get Altana Balances", annotations: readOnly },
    handler: async (runtime, input) => {
      const target = resolveWalletFromRuntime(runtime, {
        address: input.address as string | undefined,
      });
      return runtime.celina.altana.getBalances(target, {
        tokens: input.tokens as `0x${string}`[] | undefined,
      });
    },
  },
  {
    name: "get_altana_holdings",
    description:
      "Discover which ERC-20 tokens a wallet holds on Celo via the Altana relay, then read each live (BEP-677 scaling aware). Zero balances are dropped unless include_zero is set. Omit address to use the session wallet when CELO_PRIVATE_KEY is set.",
    inputSchema: z.object({
      address: optionalWalletAddressSchema,
      include_zero: optionalBooleanSchema,
    }),
    families: ["read"],
    surfaces: ["mcp"],
    mcp: { title: "Get Altana Holdings", annotations: { ...readOnly, openWorldHint: true } },
    handler: async (runtime, input) => {
      const target = resolveWalletFromRuntime(runtime, {
        address: input.address as string | undefined,
      });
      return runtime.celina.altana.getHoldings(target, {
        includeZero: input.include_zero as boolean | undefined,
      });
    },
  },
  {
    name: "get_altana_fee_currencies",
    description:
      "List the tokens Altana's relay accepts as a fee on Celo, with live rates. Use before execute_altana_admin / grant_altana_session to pick a fee_token.",
    inputSchema: z.object({}),
    families: ["read"],
    surfaces: ["mcp"],
    mcp: { title: "Get Altana Fee Currencies", annotations: { ...readOnly, openWorldHint: true } },
    handler: async (runtime) => runtime.celina.altana.getFeeCurrencies(),
  },
  {
    name: "verify_altana_session",
    description:
      "Check whether a session's key is currently authorized on a wallet's Altana Celo smart account — a free, unlimited on-chain read anyone can run, not just the wallet's own app. Pass the session's SEC1-encoded public key (Session.publicKey from grant_altana_session).",
    inputSchema: z.object({
      address: requiredWalletAddressSchema.describe(
        "The Altana smart-account wallet to check.",
      ),
      session_public_key: z
        .string()
        .regex(/^0x[a-fA-F0-9]+$/)
        .describe("The session's SEC1-encoded public key (0x-hex)."),
    }),
    families: ["read"],
    surfaces: ["mcp"],
    mcp: { title: "Verify Altana Session", annotations: readOnly },
    handler: async (runtime, input) =>
      runtime.celina.altana.verifySessionKey(
        input.address as `0x${string}`,
        input.session_public_key as `0x${string}`,
      ),
  },
  {
    name: "get_altana_agent_identity",
    description:
      "Read an ERC-8004 agent identity record by its numeric agent_id from Celo's registry. There is no reverse lookup by owner — the agent_id comes from register_altana_agent_identity's result.",
    inputSchema: z.object({
      agent_id: positiveIntSchema.describe("ERC-8004 agent ID on Celo."),
    }),
    families: ["read"],
    surfaces: ["mcp"],
    mcp: { title: "Get Altana Agent Identity", annotations: readOnly },
    handler: async (runtime, input) =>
      runtime.celina.altana.getAgentIdentity(input.agent_id as number),
  },
  {
    name: "execute_altana_admin",
    description:
      "Send one or more calls from the admin wallet via Altana's relay on Celo (sponsored, flexible fee-token alternative to a plain native send). Requires CELO_PRIVATE_KEY — the Altana wallet is this key's own EIP-7702 smart account.",
    inputSchema: z.object({
      calls: altanaCallsSchema,
      fee_token: altanaFeeTokenSchema,
    }),
    families: ["execute"],
    surfaces: ["mcp"],
    requiresEnv: ["CELO_PRIVATE_KEY"],
    mcp: {
      title: "Execute Altana Admin Calls",
      annotations: { destructiveHint: true, openWorldHint: true },
    },
    handler: async (runtime, input) => {
      const altana = runtime.executors?.altana;
      if (!altana) throw new Error("Altana executor not configured.");
      return altana.executeAdmin(
        input.calls as { to: `0x${string}`; data?: `0x${string}`; value?: string }[],
        { feeToken: input.fee_token as `0x${string}` | `0x${string}`[] | undefined },
      );
    },
  },
  {
    name: "grant_altana_session",
    description:
      "Grant a scoped Altana session on the admin wallet: an allow-list of calls, per-token spend caps, and an expiry. Requires CELO_PRIVATE_KEY. The runtime persists the returned session (key + permissions) for later execute_altana_session / revoke_altana_session / pay_altana_x402 calls — celina-sdk itself never stores it. expiry_days sets how many days from now the session expires. Spend limits are raw token-unit decimal strings — mind each token's decimals.",
    inputSchema: z.object({
      permissions: z.object({
        calls: z
          .array(altanaCallPermissionSchema)
          .optional()
          .describe("Allowed calls. Omit for an unrestricted (use carefully) session."),
        spend: z.array(altanaSpendPermissionSchema).optional(),
      }),
      expiry_days: z
        .number()
        .positive()
        .describe("Days from now until the session expires."),
      fee_token: altanaFeeTokenSchema,
      x402_tokens: z
        .array(addressSchema)
        .optional()
        .describe(
          "Tokens this session may pay x402 requests in; approved in the same grant.",
        ),
    }),
    families: ["execute"],
    surfaces: ["mcp"],
    requiresEnv: ["CELO_PRIVATE_KEY"],
    mcp: {
      title: "Grant Altana Session",
      annotations: { destructiveHint: true, openWorldHint: true },
    },
    handler: async (runtime, input) => {
      const altana = runtime.executors?.altana;
      if (!altana) throw new Error("Altana executor not configured.");
      const permissions = input.permissions as {
        calls?: { to?: `0x${string}`; signature?: string }[];
        spend?: { limit: string; period: string; token?: `0x${string}` }[];
      };
      const expiryDays = input.expiry_days as number;
      const expiry = Math.floor(Date.now() / 1000) + Math.round(expiryDays * 86400);
      return altana.grantSession({
        permissions: permissions as never,
        expiry,
        feeToken: input.fee_token as `0x${string}` | `0x${string}`[] | undefined,
        x402Tokens: input.x402_tokens as `0x${string}`[] | undefined,
      });
    },
  },
  {
    name: "execute_altana_session",
    description:
      "Send one or more calls signed by the runtime's stored Altana session on Celo, within its granted permissions and spend caps. Requires a session granted earlier with grant_altana_session.",
    inputSchema: z.object({
      calls: altanaCallsSchema,
      fee_token: altanaFeeTokenSchema,
    }),
    families: ["execute"],
    surfaces: ["mcp"],
    requiresEnv: ["ALTANA_SESSION"],
    mcp: {
      title: "Execute Altana Session Calls",
      annotations: { destructiveHint: true, openWorldHint: true },
    },
    handler: async (runtime, input) => {
      const altana = runtime.executors?.altana;
      if (!altana) throw new Error("Altana executor not configured.");
      return altana.executeSession(
        input.calls as { to: `0x${string}`; data?: `0x${string}`; value?: string }[],
        { feeToken: input.fee_token as `0x${string}` | `0x${string}`[] | undefined },
      );
    },
  },
  {
    name: "revoke_altana_session",
    description:
      "Revoke the runtime's stored Altana session on every Celo chain that holds it, and delete it locally. Requires a session granted earlier with grant_altana_session.",
    inputSchema: z.object({}),
    families: ["execute"],
    surfaces: ["mcp"],
    requiresEnv: ["ALTANA_SESSION"],
    mcp: {
      title: "Revoke Altana Session",
      annotations: { destructiveHint: true, openWorldHint: true },
    },
    handler: async (runtime) => {
      const altana = runtime.executors?.altana;
      if (!altana) throw new Error("Altana executor not configured.");
      return altana.revokeSession();
    },
  },
  {
    name: "register_altana_agent_identity",
    description:
      "Mint or update the admin wallet's ERC-8004 agent identity on Celo (two-phase register + setAgentURI). A wallet already owning an identity has that record updated instead of minting a second one. Requires CELO_PRIVATE_KEY. Every field is optional — Altana fills unset ones with its own defaults.",
    inputSchema: z.object({
      name: optionalStringSchema,
      description: optionalStringSchema,
      image: optionalStringSchema,
      endpoint: optionalStringSchema,
    }),
    families: ["execute"],
    surfaces: ["mcp"],
    requiresEnv: ["CELO_PRIVATE_KEY"],
    mcp: {
      title: "Register Altana Agent Identity",
      annotations: { destructiveHint: true, openWorldHint: true },
    },
    handler: async (runtime, input) => {
      const altana = runtime.executors?.altana;
      if (!altana) throw new Error("Altana executor not configured.");
      return altana.registerAgentIdentity({
        name: input.name as string | undefined,
        description: input.description as string | undefined,
        image: input.image as string | undefined,
        endpoint: input.endpoint as string | undefined,
      });
    },
  },
  {
    name: "pay_altana_x402",
    description:
      "Fetch a URL, transparently paying an x402/B402 402 challenge with the runtime's stored Altana session (Permit2 or EIP-3009), and return the paid response. The session must have been granted with x402_tokens naming the payment token; a payment over its spend cap is refused before signing. Requires a session granted earlier with grant_altana_session.",
    inputSchema: z.object({
      url: z.string().url(),
      method: optionalStringSchema,
      body: optionalStringSchema,
    }),
    families: ["execute"],
    surfaces: ["mcp"],
    requiresEnv: ["ALTANA_SESSION"],
    mcp: {
      title: "Pay Altana x402 Request",
      annotations: { destructiveHint: true, openWorldHint: true },
    },
    handler: async (runtime, input) => {
      const altana = runtime.executors?.altana;
      if (!altana) throw new Error("Altana executor not configured.");
      return altana.payWithX402(input.url as string, {
        method: input.method as string | undefined,
        body: input.body as string | undefined,
      });
    },
  },
];
