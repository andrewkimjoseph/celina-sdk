import { describe, expect, it, vi } from "vitest";
import type { PublicClient } from "viem";

const WALLET = "0x1234567890abcdef1234567890abcdef12345678" as const;
const SESSION_KEY = `0x${"ab".repeat(33)}` as `0x${string}`;
const KEY_HASH = `0x${"cd".repeat(32)}` as `0x${string}`;
const CELO_CHAIN_ID = 42220;

const balancesResult = { native: { token: "CELO", amount: "1" } };
const holdingsResult = { holdings: [] };
const feeCurrenciesResult = { currencies: [] };
const keysResult = {
  keys: [{ keyHash: KEY_HASH }],
  keyHashes: [KEY_HASH],
};

const balances = vi.fn(async () => balancesResult);
const holdings = vi.fn(async () => holdingsResult);
const feeCurrencies = vi.fn(async () => feeCurrenciesResult);
const createClient = vi.fn(() => ({ balances, holdings, feeCurrencies }));
const getKeys = vi.fn(async () => keysResult);
const accountHasKey = vi.fn(async () => true);
const keyHashForSessionOrKey = vi.fn(() => KEY_HASH);
const getErc8004Agent = vi.fn(async () => ({
  owner: WALLET,
  agentUri: "data:application/json;base64,eyJmb28iOiAiYmFyIn0=",
}));
const decodeErc8004AgentUri = vi.fn(() => ({
  type: "AgentCard",
  name: "Celina Agent",
  description: "A test agent",
  services: [],
  registrations: [],
}));
const erc8004Registry = vi.fn((chainId: number) =>
  `0x${chainId.toString(16).padStart(40, "0")}`,
);

vi.mock("@altananetwork/sdk", () => ({
  CELO: { chain: {}, chainId: CELO_CHAIN_ID, keyStore: "0x0" },
  ERC8004_ADDRESSES: { [CELO_CHAIN_ID]: "0x0" },
  erc8004Registry,
  createClient,
  getKeys,
  accountHasKey,
  keyHashForSessionOrKey,
  getErc8004Agent,
  decodeErc8004AgentUri,
}));

const { AltanaService } = await import("../../src/services/altana.service.js");
type CeloClientFactory = import("../../src/clients/celo-client.js").CeloClientFactory;

function fakeClientFactory(): CeloClientFactory {
  return {
    getClients: () => ({ public: {} as unknown as PublicClient }),
  } as CeloClientFactory;
}

describe("AltanaService", () => {
  it("constructs an Altana client pinned to Celo mainnet with the celina app code", () => {
    new AltanaService(fakeClientFactory());

    expect(createClient).toHaveBeenCalledWith({
      chains: [expect.objectContaining({ chainId: CELO_CHAIN_ID })],
      appCode: "celina",
    });
  });

  it("getBalances forwards the wallet and tokens to client.balances", async () => {
    const service = new AltanaService(fakeClientFactory());
    const tokens = ["0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as const];
    const result = await service.getBalances(WALLET, { tokens });

    expect(balances).toHaveBeenCalledWith({ wallet: WALLET, tokens });
    expect(result).toBe(balancesResult);
  });

  it("getHoldings forwards includeZero to client.holdings", async () => {
    const service = new AltanaService(fakeClientFactory());
    const result = await service.getHoldings(WALLET, { includeZero: true });

    expect(holdings).toHaveBeenCalledWith({ wallet: WALLET, includeZero: true });
    expect(result).toBe(holdingsResult);
  });

  it("getFeeCurrencies reads client.feeCurrencies with no arguments", async () => {
    const service = new AltanaService(fakeClientFactory());
    const result = await service.getFeeCurrencies();

    expect(feeCurrencies).toHaveBeenCalledWith();
    expect(result).toBe(feeCurrenciesResult);
  });

  it("getActiveKeys reads the Keystore via the shared Celo public client", async () => {
    const service = new AltanaService(fakeClientFactory());
    const result = await service.getActiveKeys(WALLET);

    expect(getKeys).toHaveBeenCalledWith(expect.anything(), WALLET);
    expect(result.keyHashes).toEqual([KEY_HASH]);
  });

  it("verifySessionKey hashes the session's public key and checks account authority", async () => {
    const service = new AltanaService(fakeClientFactory());
    const result = await service.verifySessionKey(WALLET, SESSION_KEY);

    expect(keyHashForSessionOrKey).toHaveBeenCalledWith(SESSION_KEY);
    expect(accountHasKey).toHaveBeenCalledWith(expect.anything(), WALLET, KEY_HASH);
    expect(result).toEqual({
      walletAddress: WALLET,
      keyHash: KEY_HASH,
      authorized: true,
    });
  });

  it("getAgentIdentity reads the ERC-8004 registry and decodes the agent URI", async () => {
    const service = new AltanaService(fakeClientFactory());
    const result = await service.getAgentIdentity(42);

    expect(getErc8004Agent).toHaveBeenCalledWith(
      expect.objectContaining({ chainId: CELO_CHAIN_ID }),
      42n,
    );
    expect(erc8004Registry).toHaveBeenCalledWith(CELO_CHAIN_ID);
    expect(result.agentId).toBe("42");
    expect(result.owner).toBe(WALLET);
    expect(result.name).toBe("Celina Agent");
    expect(result.description).toBe("A test agent");
  });

  it("getAgentIdentity accepts a bigint or string agent id", async () => {
    const service = new AltanaService(fakeClientFactory());
    await service.getAgentIdentity(42n);
    await service.getAgentIdentity("42");

    expect(getErc8004Agent).toHaveBeenCalledWith(expect.anything(), 42n);
  });
});
