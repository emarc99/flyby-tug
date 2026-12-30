// Shared TUG session + Stellar Testnet client.
// Every browser gets an instant session keypair (stored in localStorage to preserve faucet gifts)
// and joins the single shared `b"rope"` delegation on Flyby.

import { engineAddress, type Flyby, gas, needsTokens, readOptions, run, until } from "@flyby/sdk";
import { Client as StellarTug } from "@flyby/sdk/bindings/stellar/tug/index.js";
import { toBase58 } from "@thruputchain/client";
import { recordOf } from "../../lent.ts";
import { fund } from "../../storage.ts";
import { Tug } from "./tug.ts";

export const ROUND_TARGET = 20n;
export const SIDE_LEFT = 0n;
export const SIDE_RIGHT = 1n;
export const ROPE_KEY = new TextEncoder().encode("rope");

export interface AppContracts {
  network: Flyby["status"]["network"];
  hub: string;
  operator: number;
  tokens: Flyby["status"]["tokens"];
  home: string;
  app: string;
}

export interface RopeSnapshot {
  round: bigint;
  leftPulls: bigint;
  rightPulls: bigint;
  leftWins: bigint;
  rightWins: bigint;
  roundBaseLeft: bigint;
  roundBaseRight: bigint;
}

export function normalizeRope(raw: {
  round: number | bigint;
  left_pulls: number | bigint;
  right_pulls: number | bigint;
  left_wins: number | bigint;
  right_wins: number | bigint;
  round_base_left: number | bigint;
  round_base_right: number | bigint;
}): RopeSnapshot {
  return {
    round: BigInt(raw.round),
    leftPulls: BigInt(raw.left_pulls),
    rightPulls: BigInt(raw.right_pulls),
    leftWins: BigInt(raw.left_wins),
    rightWins: BigInt(raw.right_wins),
    roundBaseLeft: BigInt(raw.round_base_left),
    roundBaseRight: BigInt(raw.round_base_right),
  };
}

export function roundDelta(rope: RopeSnapshot) {
  const left = rope.leftPulls >= rope.roundBaseLeft ? rope.leftPulls - rope.roundBaseLeft : 0n;
  const right = rope.rightPulls >= rope.roundBaseRight ? rope.rightPulls - rope.roundBaseRight : 0n;
  return { left, right, offset: right - left };
}

export function loadPlayerSeed(app: string): Uint8Array {
  const key = `flyby-tug-player-${app}`;
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved) as number[];
      if (Array.isArray(parsed) && parsed.length === 32) {
        return Uint8Array.from(parsed);
      }
    }
    const fresh = crypto.getRandomValues(new Uint8Array(32));
    localStorage.setItem(key, JSON.stringify([...fresh]));
    return fresh;
  } catch {
    return crypto.getRandomValues(new Uint8Array(32));
  }
}

export function shortKey(bytes: Uint8Array): string {
  const b58 = toBase58(bytes);
  return `${b58.slice(0, 4)}…${b58.slice(-4)}`;
}

export class TugSession {
  readonly flyby: Flyby;
  readonly contracts: AppContracts;
  readonly delegation: bigint;
  readonly player;
  readonly playerAddress: string;
  readonly appAddress;
  readonly #home: StellarTug;
  #funding?: Promise<void>;

  constructor(flyby: Flyby, contracts: AppContracts, delegation: bigint, seed: Uint8Array) {
    this.flyby = flyby;
    this.contracts = contracts;
    this.delegation = delegation;
    this.player = flyby.wallet(seed);
    this.playerAddress = toBase58(this.player.account.address);
    this.appAddress = engineAddress(contracts.app);
    this.#home = new StellarTug({
      ...readOptions(flyby.status.network),
      contractId: contracts.home,
    });
  }

  ensureFunded(): Promise<void> {
    return (this.#funding ??= fund(this.flyby, this.player.account.address).catch((e) => {
      this.#funding = undefined;
      throw e;
    }));
  }

  async #runWithFunding(invocation: Parameters<typeof run>[1]) {
    await this.ensureFunded();
    try {
      return await run(this.player, invocation);
    } catch (e) {
      if (!needsTokens(e)) throw e;
      this.#funding = undefined;
      await this.ensureFunded();
      return await run(this.player, invocation);
    }
  }

  async pull(side: typeof SIDE_LEFT | typeof SIDE_RIGHT) {
    const start = performance.now();
    const res = await this.#runWithFunding(
      Tug.v0_1.pull.invocation(this.appAddress, gas(), { delegation: this.delegation, side }),
    );
    return { ms: Math.max(1, Math.round(performance.now() - start)), block: Number(res.receipt.blockHeight) };
  }

  async burst(side: typeof SIDE_LEFT | typeof SIDE_RIGHT, count = 5) {
    await this.ensureFunded();
    const start = performance.now();
    const calls = Array.from({ length: count }, () =>
      run(
        this.player,
        Tug.v0_1.pull.invocation(this.appAddress, gas(), { delegation: this.delegation, side }),
      ),
    );
    const results = await Promise.allSettled(calls);
    const ms = Math.max(1, Math.round(performance.now() - start));
    const blocks = new Set<number>();
    let succeeded = 0;
    let firstError: unknown;
    for (const r of results) {
      if (r.status === "fulfilled") {
        succeeded += 1;
        blocks.add(Number(r.value.receipt.blockHeight));
      } else if (firstError === undefined) {
        firstError = r.reason;
      }
    }
    return { succeeded, failed: count - succeeded, ms, blocks: [...blocks].sort((a, b) => a - b), firstError };
  }

  async claimRound() {
    const start = performance.now();
    const res = await this.#runWithFunding(
      Tug.v0_1.claimRound.invocation(this.appAddress, gas(), { delegation: this.delegation }),
    );
    return { ms: Math.max(1, Math.round(performance.now() - start)), block: Number(res.receipt.blockHeight) };
  }

  async commitAndAwaitStellar() {
    const before = (await recordOf(this.flyby.status, this.contracts.home, ROPE_KEY))?.commits;
    const start = performance.now();
    const res = await this.#runWithFunding(
      Tug.v0_1.commit.invocation(this.appAddress, gas(), { delegation: this.delegation }),
    );
    const txMs = Math.max(1, Math.round(performance.now() - start));
    await until(1000, async () => {
      const now = (await recordOf(this.flyby.status, this.contracts.home, ROPE_KEY))?.commits;
      return now !== before;
    }).catch(() => {});
    return { txMs, block: Number(res.receipt.blockHeight), stellar: await this.readStellar() };
  }

  async readSession() {
    const { value, stateBlockHeight } = await Tug.v0_1.rope.view({
      client: this.flyby.client,
      address: this.appAddress,
      args: { delegation: this.delegation },
    });
    return {
      rope: value ? normalizeRope(value) : null,
      block: Number(stateBlockHeight),
    };
  }

  async readStellar() {
    const [ropeTx, rec] = await Promise.all([
      this.#home.rope(),
      recordOf(this.flyby.status, this.contracts.home, ROPE_KEY),
    ]);
    return {
      rope: normalizeRope(ropeTx.result.unwrap()),
      commits: rec?.commits ?? 0n,
    };
  }
}
