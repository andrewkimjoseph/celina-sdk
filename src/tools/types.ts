import type { z } from "zod";
import type { CelinaClient } from "../index.js";

export type ToolSurface = "mcp" | "browser";
export type ToolFamily = "read" | "prepare" | "execute";
export type ToolEnvRequirement =
  | "CELO_PRIVATE_KEY"
  | "SELF_AGENT_PRIVATE_KEY"
  | "SELF_SESSION"
  | "ALTANA_SESSION";

export type WalletInput = {
  address?: string;
  wallet_address?: string;
  from?: string;
};

export type McpToolAnnotations = {
  readOnlyHint?: boolean;
  idempotentHint?: boolean;
  destructiveHint?: boolean;
  openWorldHint?: boolean;
};

export type McpToolMeta = {
  title?: string;
  annotations?: McpToolAnnotations;
  /** MCP adapter uses okSelfSession for QR registration flows. */
  responseKind?: "default" | "self_session";
};

export type ToolRuntimeHooks = {
  beforePrepareSend?: (params: {
    sender: `0x${string}`;
    token: string;
    amount: string;
  }) => Promise<void>;
};

export type TransactionExecutors = {
  estimateSend: (
    to: `0x${string}`,
    token: string,
    amount: string,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  sendToken: (
    to: `0x${string}`,
    token: string,
    amount: string,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
};

export type MentoFxExecutors = {
  estimate: (
    tokenIn: string,
    tokenOut: string,
    amount: string,
    options?: {
      recipient?: `0x${string}`;
      slippageTolerance?: number;
      deadlineMinutes?: number;
    },
  ) => Promise<unknown>;
  execute: (
    tokenIn: string,
    tokenOut: string,
    amount: string,
    options?: {
      recipient?: `0x${string}`;
      slippageTolerance?: number;
      deadlineMinutes?: number;
    },
  ) => Promise<unknown>;
};

export type UniswapExecutors = {
  estimate: (
    tokenIn: string,
    tokenOut: string,
    amount: string,
    options?: {
      recipient?: `0x${string}`;
      slippageTolerance?: number;
      deadlineMinutes?: number;
    },
  ) => Promise<unknown>;
  execute: (
    tokenIn: string,
    tokenOut: string,
    amount: string,
    options?: {
      recipient?: `0x${string}`;
      slippageTolerance?: number;
      deadlineMinutes?: number;
    },
  ) => Promise<unknown>;
};

export type AaveExecutors = {
  supply: (token: string, amount: string) => Promise<unknown>;
  withdraw: (
    token: string,
    amount?: string,
    withdrawMax?: boolean,
  ) => Promise<unknown>;
};

export type ContractExecutors = {
  executeFunction: (params: {
    contractAddress: `0x${string}`;
    functionName: string;
    abi: unknown;
    functionArgs?: unknown[];
    value?: string;
  }) => Promise<unknown>;
};

export type GoodDollarWriteExecutors = {
  claimDailyUbi: () => Promise<unknown>;
  estimateReserveSwap: (
    tokenIn: string,
    tokenOut: string,
    amount: string,
    options?: {
      recipient?: `0x${string}`;
      slippageTolerance?: number;
    },
  ) => Promise<unknown>;
  executeReserveSwap: (
    tokenIn: string,
    tokenOut: string,
    amount: string,
    options?: {
      recipient?: `0x${string}`;
      slippageTolerance?: number;
    },
  ) => Promise<unknown>;
};

export type GoodDollarIdentityExecutors = {
  getFaceVerificationLink: (callbackUrl: string) => Promise<unknown>;
};

export type GoodDollarIdentityWriteExecutors = {
  connectIdentity: (
    connectedAccount: `0x${string}`,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  disconnectIdentity: (
    connectedAccount: `0x${string}`,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
};

export type GovernanceWriteExecutors = {
  lockCelo: (amount: string, signer?: "celo" | "self_agent") => Promise<unknown>;
  unlockCelo: (amount: string, signer?: "celo" | "self_agent") => Promise<unknown>;
  relockCelo: (
    index: number,
    amount: string,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  withdrawCelo: (signer?: "celo" | "self_agent") => Promise<unknown>;
  vote: (
    proposalId: number,
    vote: "Abstain" | "No" | "Yes",
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  upvote: (proposalId: number, signer?: "celo" | "self_agent") => Promise<unknown>;
  dequeueProposalsIfReady: (signer?: "celo" | "self_agent") => Promise<unknown>;
  revokeGovernanceVotes: (signer?: "celo" | "self_agent") => Promise<unknown>;
  revokeGovernanceUpvote: (
    proposalId?: number,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
};

export type StakingWriteExecutors = {
  stake: (
    groupAddress: `0x${string}`,
    amount: string,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  activateStake: (
    groupAddress: `0x${string}`,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  unstake: (
    groupAddress: `0x${string}`,
    amount: string,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  delegatePower: (
    delegatee: `0x${string}`,
    percent: number,
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
  undelegatePower: (
    delegatee: `0x${string}`,
    request: { percent?: number; all?: boolean },
    signer?: "celo" | "self_agent",
  ) => Promise<unknown>;
};

export type AccountWriteExecutors = {
  registerAccount: (signer?: "celo" | "self_agent") => Promise<unknown>;
};

export type SelfExecutors = {
  verifyAgent: (args: Record<string, unknown>) => Promise<unknown>;
  lookupAgent: (agentId: number) => Promise<unknown>;
  verifyRequest: (args: Record<string, unknown>) => Promise<unknown>;
  registerAgent: (args: Record<string, unknown>) => Promise<unknown>;
  checkRegistration: (sessionId: string) => Promise<unknown>;
  getIdentity: () => Promise<unknown>;
  refreshProof: (args: Record<string, unknown>) => Promise<unknown>;
  deregisterAgent: () => Promise<unknown>;
  signRequest: (args: Record<string, unknown>) => Promise<unknown>;
  authenticatedFetch: (args: Record<string, unknown>) => Promise<unknown>;
};

/** A single Altana relay call: `{ to, data?, value? }`, mirroring `@altananetwork/sdk`'s `Call`. */
export type AltanaCall = {
  to: `0x${string}`;
  data?: `0x${string}`;
  /** Decimal string, wei. */
  value?: string;
};

/** One allowed-call rule for a granted session (AND semantics between the fields present). */
export type AltanaCallPermission = {
  to?: `0x${string}`;
  signature?: string;
};

/** A per-token spend cap for a granted session. Omit `token` for the native CELO cap. */
export type AltanaSpendPermission = {
  /** Decimal string, in the token's smallest unit. */
  limit: string;
  period: "minute" | "hour" | "day" | "week" | "month" | "year";
  token?: `0x${string}`;
};

/** Parameters for `grant_altana_session`, mirroring `GrantSessionOptions`. */
export type AltanaGrantSessionParams = {
  permissions: {
    calls?: AltanaCallPermission[];
    spend?: AltanaSpendPermission[];
  };
  /** Unix epoch seconds when the session expires. */
  expiry: number;
  feeToken?: `0x${string}` | `0x${string}`[];
  /** Tokens the session may pay x402 requests in (approved in the same grant). */
  x402Tokens?: `0x${string}`[];
};

/** Parts of an ERC-8004 identity record to write (all optional; Altana fills the rest). */
export type AltanaAgentRecord = {
  name?: string;
  description?: string;
  image?: string;
  endpoint?: string;
};

/**
 * Everything an Altana write needs a signer for. This is an interface only —
 * same convention as `AaveExecutors` / `GovernanceWriteExecutors`: the
 * runtime (e.g. celina-mcp) sources `CELO_PRIVATE_KEY`, holds the granted
 * session (key + permissions), and calls `@altananetwork/sdk` itself.
 * celina-sdk never sees or stores a session's private key.
 */
export type AltanaExecutors = {
  /** Admin-signed `execute` via Altana's relay (requires `CELO_PRIVATE_KEY`). */
  executeAdmin: (
    calls: AltanaCall[],
    opts?: { feeToken?: `0x${string}` | `0x${string}`[] },
  ) => Promise<unknown>;
  /** Grant a scoped session on the admin wallet (requires `CELO_PRIVATE_KEY`). */
  grantSession: (params: AltanaGrantSessionParams) => Promise<unknown>;
  /** Session-signed `execute` via Altana's relay (requires a stored session). */
  executeSession: (
    calls: AltanaCall[],
    opts?: { feeToken?: `0x${string}` | `0x${string}`[] },
  ) => Promise<unknown>;
  /** Revoke the runtime's stored session on every chain that holds it. */
  revokeSession: () => Promise<unknown>;
  /** Two-phase ERC-8004 register + `setAgentURI` (requires `CELO_PRIVATE_KEY`). */
  registerAgentIdentity: (record: AltanaAgentRecord) => Promise<unknown>;
  /** `fetchWithX402` against a paid URL, signed with the stored session. */
  payWithX402: (
    url: string,
    init?: { method?: string; body?: string },
  ) => Promise<unknown>;
};

export type ToolRuntimeExecutors = {
  transaction?: TransactionExecutors;
  mentoFx?: MentoFxExecutors;
  uniswap?: UniswapExecutors;
  aave?: AaveExecutors;
  contract?: ContractExecutors;
  gooddollarWrite?: GoodDollarWriteExecutors;
  gooddollarIdentity?: GoodDollarIdentityExecutors;
  gooddollarIdentityWrite?: GoodDollarIdentityWriteExecutors;
  governanceWrite?: GovernanceWriteExecutors;
  stakingWrite?: StakingWriteExecutors;
  accountWrite?: AccountWriteExecutors;
  self?: SelfExecutors;
  altana?: AltanaExecutors;
};

export interface ToolRuntime {
  celina: CelinaClient;
  resolveWallet: (input?: WalletInput) => `0x${string}`;
  hooks?: ToolRuntimeHooks;
  executors?: ToolRuntimeExecutors;
  /** MCP session wallet metadata for get_wallet_address. */
  mcpWallet?: {
    address?: `0x${string}`;
    hasWallet: boolean;
    /** Which configured key resolves to `address` when no explicit signer is requested. */
    signer?: "celo" | "self_agent";
    /** Invalid env key messages when a key is set but malformed. */
    keyErrors?: {
      celo?: string;
      selfAgent?: string;
    };
    /** Every configured signer's address — lets a single call see both wallets at once. */
    wallets?: {
      celo?: { address: `0x${string}` };
      self_agent?: { address: `0x${string}` };
    };
  };
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
  families: ToolFamily[];
  surfaces?: ToolSurface[];
  requiresEnv?: ToolEnvRequirement[];
  mcp?: McpToolMeta;
  handler: (runtime: ToolRuntime, input: Record<string, unknown>) => Promise<unknown>;
}

export type FilterToolsOptions = {
  surface?: ToolSurface;
  families?: ToolFamily[];
  names?: string[];
  /** When false, omit tools that require CELO_PRIVATE_KEY or SELF_AGENT_PRIVATE_KEY. Default true. */
  serverKeyToolsEnabled?: boolean;
  /** When false, omit Self registration session tools. Default true. */
  selfSessionToolsEnabled?: boolean;
  /** When false, omit tools that require a granted Altana session. Default true. */
  altanaSessionToolsEnabled?: boolean;
  /** When false, omit estimate_* gas simulation tools. Default true. */
  estimateToolsEnabled?: boolean;
};
