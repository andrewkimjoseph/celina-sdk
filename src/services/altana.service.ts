/**
 * Altana (read-only) adapter — Celo mainnet only.
 *
 * Wraps `@altananetwork/sdk` reads: smart-account balances/holdings, relay
 * fee currencies, on-chain session-key verification, and ERC-8004 agent
 * identity lookups. No signer, no execution, no session storage — every
 * write (execute, grantSession, revokeSession, registerAgentIdentity,
 * fetchWithX402) is a `ToolRuntimeExecutors.altana` concern, implemented by
 * the runtime (e.g. celina-mcp), exactly like Aave/Governance/Staking writes.
 *
 * Scope: Celo mainnet (42220) only. No testnet, no BNB/Ethereum/Base, no
 * ERC-8183 (that job-escrow stack is BNB-only — see `config/altana.ts`).
 */
import type { Address, Hex } from "viem";
import {
  accountHasKey,
  createClient,
  decodeErc8004AgentUri,
  getErc8004Agent,
  getKeys,
  keyHashForSessionOrKey,
  type AccountKey,
  type BalancesResult,
  type Client,
  type Erc8004RegistrationFile,
  type FeeCurrenciesResult,
  type HoldingsResult,
} from "@altananetwork/sdk";
import type { CeloClientFactory } from "../clients/celo-client.js";
import {
  ALTANA_CELO,
  erc8004Registry,
  resolveAltanaAppCode,
  type AltanaServiceConfig,
} from "../config/altana.js";

export type { AltanaServiceConfig };
export type { BalancesResult as AltanaBalancesResult };
export type { HoldingsResult as AltanaHoldingsResult };
export type { FeeCurrenciesResult as AltanaFeeCurrenciesResult };
export type { AccountKey as AltanaAccountKey };

/** Options for `AltanaService.getBalances`. */
export interface GetAltanaBalancesOptions {
  /** ERC-20 tokens to include alongside the native CELO balance. */
  tokens?: readonly Address[];
}

/** Options for `AltanaService.getHoldings`. */
export interface GetAltanaHoldingsOptions {
  /** Keep tokens the relay lists but whose live balance is zero. Default false. */
  includeZero?: boolean;
}

/** Every active key (admin + session) on a wallet's Celo smart account. */
export interface AltanaActiveKeys {
  keys: readonly AccountKey[];
  keyHashes: readonly Hex[];
}

/** Result of checking whether a session's key is currently authorized. */
export interface VerifyAltanaSessionResult {
  walletAddress: Address;
  /** The account-level key hash checked (`keyHashForSessionOrKey`). */
  keyHash: Hex;
  /** True when the account still holds this key (not revoked). */
  authorized: boolean;
}

/** A decoded ERC-8004 agent identity record, read from the Celo registry. */
export interface AltanaAgentIdentity {
  agentId: string;
  owner: Address;
  registry: Address;
  name: string;
  description: string;
  image?: string;
  services: Erc8004RegistrationFile["services"];
  registrations: Erc8004RegistrationFile["registrations"];
}

/**
 * Read-only Altana insight for Celo smart-account wallets.
 *
 * Exposed from `createCelinaClient()` as `client.altana`.
 */
export class AltanaService {
  private readonly client: Client;

  constructor(
    private readonly clientFactory: CeloClientFactory,
    config: AltanaServiceConfig = {},
  ) {
    this.client = createClient({
      chains: [ALTANA_CELO],
      appCode: resolveAltanaAppCode(config),
    });
  }

  /**
   * Native (CELO) and optional ERC-20 balances for a wallet address on Celo.
   * Works for any address, including a counterfactual Altana wallet that has
   * never executed — this is a plain read, no relay, no signer.
   */
  async getBalances(
    address: Address,
    opts: GetAltanaBalancesOptions = {},
  ): Promise<BalancesResult> {
    return this.client.balances({ wallet: address, tokens: opts.tokens });
  }

  /**
   * Discover which ERC-20 tokens a wallet holds on Celo, via the Altana
   * relay, then read each one live (BEP-677 scaling aware).
   */
  async getHoldings(
    address: Address,
    opts: GetAltanaHoldingsOptions = {},
  ): Promise<HoldingsResult> {
    return this.client.holdings({
      wallet: address,
      includeZero: opts.includeZero,
    });
  }

  /** Tokens the Altana relay accepts as a fee on Celo, with live rates. */
  async getFeeCurrencies(): Promise<FeeCurrenciesResult> {
    return this.client.feeCurrencies();
  }

  /**
   * Every key (admin + session) the Celo smart account currently holds,
   * with their key hashes. Free, unlimited Keystore/account read.
   */
  async getActiveKeys(address: Address): Promise<AltanaActiveKeys> {
    const { public: publicClient } = this.clientFactory.getClients();
    const result = await getKeys(publicClient, address);
    return { keys: result.keys, keyHashes: result.keyHashes };
  }

  /**
   * Is a session's key currently authorized on `walletAddress`'s Celo smart
   * account? Pass the session's SEC1-encoded secp256k1 public key (the same
   * value `grantSession` returns as `Session.publicKey`). Mirrors Altana's
   * documented "verify an agent's authority from anywhere" read — free,
   * unlimited, and usable by any third party, not just the wallet's own app.
   */
  async verifySessionKey(
    walletAddress: Address,
    sessionPublicKey: Hex,
  ): Promise<VerifyAltanaSessionResult> {
    const { public: publicClient } = this.clientFactory.getClients();
    const keyHash = keyHashForSessionOrKey(sessionPublicKey);
    const authorized = await accountHasKey(publicClient, walletAddress, keyHash);
    return { walletAddress, keyHash, authorized };
  }

  /**
   * Read an ERC-8004 agent's identity record by its numeric agent id on the
   * Celo registry. There is no reverse lookup by owner address — the agent
   * id comes from registration (`register_altana_agent_identity`'s result).
   */
  async getAgentIdentity(
    agentId: bigint | number | string,
  ): Promise<AltanaAgentIdentity> {
    const id = typeof agentId === "bigint" ? agentId : BigInt(agentId);
    const { owner, agentUri } = await getErc8004Agent(ALTANA_CELO, id);
    const record = decodeErc8004AgentUri(agentUri);
    return {
      agentId: id.toString(),
      owner,
      registry: erc8004Registry(ALTANA_CELO.chainId),
      name: record.name,
      description: record.description,
      image: record.image,
      services: record.services,
      registrations: record.registrations,
    };
  }
}
