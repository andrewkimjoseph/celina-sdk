import { describe, expect, it } from "vitest";
import {
  assertSnakeCaseInputKeys,
  getMcpToolNames,
  getToolDefinition,
} from "../../src/tools/catalog.js";
import type { ToolRuntime } from "../../src/tools/types.js";

const ALTANA_READ_TOOLS = [
  "get_altana_balances",
  "get_altana_holdings",
  "get_altana_fee_currencies",
  "verify_altana_session",
  "get_altana_agent_identity",
] as const;

const ALTANA_CELO_PRIVATE_KEY_TOOLS = [
  "execute_altana_admin",
  "grant_altana_session",
  "register_altana_agent_identity",
] as const;

const ALTANA_SESSION_TOOLS = [
  "execute_altana_session",
  "revoke_altana_session",
  "pay_altana_x402",
] as const;

const WALLET = "0x1234567890abcdef1234567890abcdef12345678";

/** Minimal runtime: a stub `celina.altana` plus a stub `executors.altana`. */
function fakeRuntime(opts: {
  altana?: Record<string, unknown>;
  executors?: Record<string, unknown>;
}): ToolRuntime {
  return {
    celina: { altana: opts.altana ?? {} } as never,
    resolveWallet: (input?: { address?: string; wallet_address?: string }) =>
      (input?.address ?? input?.wallet_address ?? WALLET) as `0x${string}`,
    executors: opts.executors ? { altana: opts.executors } : undefined,
  } as unknown as ToolRuntime;
}

describe("Altana tool catalog", () => {
  it("registers all 11 Altana tools on the MCP surface", () => {
    const mcp = getMcpToolNames();
    for (const name of [
      ...ALTANA_READ_TOOLS,
      ...ALTANA_CELO_PRIVATE_KEY_TOOLS,
      ...ALTANA_SESSION_TOOLS,
    ]) {
      expect(mcp, `missing ${name}`).toContain(name);
    }
  });

  it("exposes Altana tools on the MCP surface only (no browser surface)", () => {
    for (const name of [
      ...ALTANA_READ_TOOLS,
      ...ALTANA_CELO_PRIVATE_KEY_TOOLS,
      ...ALTANA_SESSION_TOOLS,
    ]) {
      const def = getToolDefinition(name)!;
      expect(def.surfaces, `${name} surfaces`).toEqual(["mcp"]);
    }
  });

  it("read tools are read-only with no env requirement", () => {
    for (const name of ALTANA_READ_TOOLS) {
      const def = getToolDefinition(name);
      expect(def, `missing ${name}`).toBeDefined();
      expect(def!.families).toEqual(["read"]);
      expect(def!.mcp?.annotations?.readOnlyHint).toBe(true);
      expect(def!.requiresEnv ?? []).toEqual([]);
      expect(() => assertSnakeCaseInputKeys(def!)).not.toThrow();
    }
  });

  it("admin-signer write tools require CELO_PRIVATE_KEY", () => {
    for (const name of ALTANA_CELO_PRIVATE_KEY_TOOLS) {
      const def = getToolDefinition(name)!;
      expect(def.families).toEqual(["execute"]);
      expect(def.requiresEnv).toEqual(["CELO_PRIVATE_KEY"]);
      expect(() => assertSnakeCaseInputKeys(def)).not.toThrow();
    }
  });

  it("session-signed write tools require ALTANA_SESSION", () => {
    for (const name of ALTANA_SESSION_TOOLS) {
      const def = getToolDefinition(name)!;
      expect(def.families).toEqual(["execute"]);
      expect(def.requiresEnv).toEqual(["ALTANA_SESSION"]);
      expect(() => assertSnakeCaseInputKeys(def)).not.toThrow();
    }
  });

  it("hosted MCP profile (no server key, no Altana session) omits every Altana write tool but keeps the reads", () => {
    const hosted = getMcpToolNames({
      serverKeyToolsEnabled: false,
      selfSessionToolsEnabled: false,
      altanaSessionToolsEnabled: false,
      estimateToolsEnabled: false,
    });
    for (const name of ALTANA_READ_TOOLS) {
      expect(hosted, `expected ${name} in hosted profile`).toContain(name);
    }
    for (const name of [...ALTANA_CELO_PRIVATE_KEY_TOOLS, ...ALTANA_SESSION_TOOLS]) {
      expect(hosted, `expected ${name} hidden from hosted profile`).not.toContain(name);
    }
  });

  it("get_altana_balances resolves the wallet and forwards tokens", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      altana: {
        getBalances: async (address: string, opts: unknown) => {
          calls.push([address, opts]);
          return { address, balances: [] };
        },
      },
    });
    const def = getToolDefinition("get_altana_balances")!;
    const tokens = ["0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"];
    const out = (await def.handler(runtime, {
      address: WALLET,
      tokens,
    })) as { address: string };

    expect(calls[0]).toEqual([WALLET, { tokens }]);
    expect(out.address).toBe(WALLET);
  });

  it("get_altana_holdings defaults include_zero to undefined when omitted", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      altana: {
        getHoldings: async (address: string, opts: unknown) => {
          calls.push([address, opts]);
          return {};
        },
      },
    });
    const def = getToolDefinition("get_altana_holdings")!;
    await def.handler(runtime, { address: WALLET });

    expect(calls[0]).toEqual([WALLET, { includeZero: undefined }]);
  });

  it("verify_altana_session forwards the address and session public key", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      altana: {
        verifySessionKey: async (address: string, key: string) => {
          calls.push([address, key]);
          return { walletAddress: address, keyHash: "0x00", authorized: false };
        },
      },
    });
    const def = getToolDefinition("verify_altana_session")!;
    const sessionKey = `0x${"ab".repeat(33)}`;
    await def.handler(runtime, { address: WALLET, session_public_key: sessionKey });

    expect(calls[0]).toEqual([WALLET, sessionKey]);
  });

  it("get_altana_agent_identity forwards the numeric agent id", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      altana: {
        getAgentIdentity: async (id: number) => {
          calls.push(id);
          return { agentId: String(id) };
        },
      },
    });
    const def = getToolDefinition("get_altana_agent_identity")!;
    await def.handler(runtime, { agent_id: 42 });

    expect(calls[0]).toBe(42);
  });

  it("execute_altana_admin throws a clear error when no executor is configured", async () => {
    const runtime = fakeRuntime({});
    const def = getToolDefinition("execute_altana_admin")!;
    await expect(
      def.handler(runtime, {
        calls: [{ to: "0x0000000000000000000000000000000000000001" }],
      }),
    ).rejects.toThrow("Altana executor not configured.");
  });

  it("execute_altana_admin forwards calls and fee_token to the executor", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      executors: {
        executeAdmin: async (c: unknown, opts: unknown) => {
          calls.push([c, opts]);
          return { status: "CONFIRMED" };
        },
      },
    });
    const def = getToolDefinition("execute_altana_admin")!;
    const callList = [{ to: "0x0000000000000000000000000000000000000001", value: "0" }];
    await def.handler(runtime, { calls: callList, fee_token: "0x0000000000000000000000000000000000000002" });

    expect(calls[0]).toEqual([
      callList,
      { feeToken: "0x0000000000000000000000000000000000000002" },
    ]);
  });

  it("grant_altana_session converts expiry_days into a future unix-epoch expiry", async () => {
    const calls: Array<{ expiry: number }> = [];
    const runtime = fakeRuntime({
      executors: {
        grantSession: async (params: { expiry: number }) => {
          calls.push(params);
          return { status: "granted" };
        },
      },
    });
    const def = getToolDefinition("grant_altana_session")!;
    const before = Math.floor(Date.now() / 1000);
    await def.handler(runtime, {
      permissions: { spend: [{ limit: "1000000000000000000", period: "day" }] },
      expiry_days: 7,
    });
    const after = Math.floor(Date.now() / 1000);

    const expiry = calls[0]!.expiry;
    expect(expiry).toBeGreaterThanOrEqual(before + 7 * 86400 - 2);
    expect(expiry).toBeLessThanOrEqual(after + 7 * 86400 + 2);
  });

  it("revoke_altana_session calls the executor with no arguments", async () => {
    let called = false;
    const runtime = fakeRuntime({
      executors: {
        revokeSession: async () => {
          called = true;
          return { status: "revoked" };
        },
      },
    });
    const def = getToolDefinition("revoke_altana_session")!;
    await def.handler(runtime, {});

    expect(called).toBe(true);
  });

  it("pay_altana_x402 forwards url, method, and body", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      executors: {
        payWithX402: async (url: string, opts: unknown) => {
          calls.push([url, opts]);
          return { status: 200 };
        },
      },
    });
    const def = getToolDefinition("pay_altana_x402")!;
    await def.handler(runtime, {
      url: "https://example.com/paid",
      method: "POST",
      body: "{}",
    });

    expect(calls[0]).toEqual([
      "https://example.com/paid",
      { method: "POST", body: "{}" },
    ]);
  });

  it("register_altana_agent_identity forwards optional identity fields", async () => {
    const calls: unknown[] = [];
    const runtime = fakeRuntime({
      executors: {
        registerAgentIdentity: async (record: unknown) => {
          calls.push(record);
          return { status: "CONFIRMED", agentId: 1n };
        },
      },
    });
    const def = getToolDefinition("register_altana_agent_identity")!;
    await def.handler(runtime, { name: "Celina Agent", description: "An agent" });

    expect(calls[0]).toEqual({
      name: "Celina Agent",
      description: "An agent",
      image: undefined,
      endpoint: undefined,
    });
  });
});
