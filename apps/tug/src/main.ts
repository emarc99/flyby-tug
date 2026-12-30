import { engineAddress, openFlyby, type StreamEvent } from "@flyby/sdk";
import { GATEWAY } from "../../gateway.ts";
import { whyNot } from "../../why.ts";
import {
  type AppContracts,
  loadPlayerSeed,
  ROPE_KEY,
  ROUND_TARGET,
  roundDelta,
  type RopeSnapshot,
  shortKey,
  SIDE_LEFT,
  SIDE_RIGHT,
  TugSession,
} from "./trip.ts";
import { decodeEvent } from "./tug.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const REFUSED: Record<string, string> = {
  RoundNotWon: "That round was already claimed or hasn't reached ±20 yet.",
  NotHere: "The shared rope is not active on this session right now.",
  BadSide: "Invalid team side.",
};

function say(text: string) {
  $("notice").textContent = text;
}

function setBadge(state: "connecting" | "online" | "offline", label: string) {
  const el = $("conn-badge");
  el.className = `badge-live ${state === "connecting" ? "" : state}`.trim();
  el.textContent = label;
}

function buildTicks() {
  const g = document.getElementById("track-ticks");
  if (!g) return;
  const ns = "http://www.w3.org/2000/svg";
  for (let i = -20; i <= 20; i++) {
    const x = 500 + i * 19.5;
    const major = i % 5 === 0;
    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", String(x));
    line.setAttribute("x2", String(x));
    line.setAttribute("y1", major ? "122" : "127");
    line.setAttribute("y2", major ? "142" : "137");
    line.setAttribute("stroke-opacity", major ? "0.9" : "0.35");
    g.appendChild(line);
  }
}

const pullTimestamps: number[] = [];
function recordPullRate(count = 1) {
  const now = performance.now();
  for (let i = 0; i < count; i++) pullTimestamps.push(now);
}

setInterval(() => {
  const cutoff = performance.now() - 5000;
  while (pullTimestamps.length > 0 && pullTimestamps[0]! < cutoff) pullTimestamps.shift();
  const rate = pullTimestamps.length / 5;
  $("pace-pps").textContent = `${rate.toFixed(1)}/s`;
}, 400);

function spawnSpark(side: "solar" | "orbit", text: string) {
  const layer = $("spark-layer");
  const el = document.createElement("span");
  el.className = `spark ${side}`;
  el.textContent = text;
  const jitter = (Math.random() - 0.5) * 14;
  el.style.left = `${(side === "solar" ? 30 : 70) + jitter}%`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 660);
}

const feedItems: HTMLLIElement[] = [];
function pushFeed(kind: "solar" | "orbit" | "win" | "muted", label: string, meta: string) {
  const ul = $("event-feed");
  if (feedItems.length === 0) ul.innerHTML = "";
  const li = document.createElement("li");
  li.className = kind;
  const left = document.createElement("span");
  left.textContent = label;
  const right = document.createElement("span");
  right.textContent = meta;
  li.append(left, right);
  ul.prepend(li);
  feedItems.unshift(li);
  if (feedItems.length > 18) feedItems.pop()?.remove();
}

let latestBlock = 0;
function showBlock(block: number) {
  if (block > latestBlock) {
    latestBlock = block;
    $("block-num").textContent = `#${block.toLocaleString()}`;
  }
}

let inFlight = 0;
let myPulls = 0;
let currentRope: RopeSnapshot | null = null;
let autoClaimedRound: bigint | null = null;
let committing = false;

function updateCounters() {
  $("inflight-count").textContent = String(inFlight);
  $("my-pulls").textContent = String(myPulls);
}

function renderSession(rope: RopeSnapshot, block: number) {
  currentRope = rope;
  showBlock(block);
  const { left, right, offset } = roundDelta(rope);

  $("round-num").textContent = String(rope.round + 1n);
  $("left-wins").textContent = String(rope.leftWins);
  $("right-wins").textContent = String(rope.rightWins);
  $("left-round").textContent = String(left);
  $("right-round").textContent = String(right);
  $("left-total").textContent = String(rope.leftPulls);
  $("right-total").textContent = String(rope.rightPulls);

  const leadEl = $("lead-readout");
  if (offset < 0n) {
    leadEl.textContent = `SOLAR ${offset}`;
    leadEl.className = "lead-readout solar-lead";
  } else if (offset > 0n) {
    leadEl.textContent = `ORBIT +${offset}`;
    leadEl.className = "lead-readout orbit-lead";
  } else {
    leadEl.textContent = "EVEN · 0";
    leadEl.className = "lead-readout";
  }

  // Clamp visual rope movement to ±20 steps (±390px in 1000px viewBox)
  const clamped = Number(offset < -ROUND_TARGET ? -ROUND_TARGET : offset > ROUND_TARGET ? ROUND_TARGET : offset);
  const shiftPx = clamped * 19.5;
  const ropeGroup = document.getElementById("rope-group");
  if (ropeGroup) ropeGroup.setAttribute("transform", `translate(${shiftPx}, 0)`);

  const fill = document.getElementById("progress-fill");
  if (fill) {
    if (shiftPx < 0) {
      fill.setAttribute("x", String(500 + shiftPx));
      fill.setAttribute("width", String(-shiftPx));
      fill.setAttribute("fill", "#E04619");
    } else {
      fill.setAttribute("x", "500");
      fill.setAttribute("width", String(shiftPx));
      fill.setAttribute("fill", "#1557E8");
    }
  }

  const knotFlag = document.getElementById("knot-flag");
  if (knotFlag) {
    knotFlag.setAttribute("fill", offset < 0n ? "#E04619" : offset > 0n ? "#1557E8" : "#111214");
  }

  // Session proof panel
  $("s-round").textContent = String(rope.round);
  $("s-wins").textContent = `${rope.leftWins} / ${rope.rightWins}`;
  $("s-pulls").textContent = `${rope.leftPulls} / ${rope.rightPulls}`;

  // Claim button visibility when threshold reached
  const readyToClaim = offset <= -ROUND_TARGET || offset >= ROUND_TARGET;
  const claimBtn = $<HTMLButtonElement>("claim-round");
  claimBtn.hidden = !readyToClaim;
  claimBtn.disabled = !readyToClaim;
  if (readyToClaim) {
    const winner = offset < 0n ? "SOLAR" : "ORBIT";
    claimBtn.textContent = `CLAIM ${winner} ROUND WIN → STELLAR`;
  }
}

function renderStellar(rope: RopeSnapshot, commits: bigint) {
  $("l1-round").textContent = String(rope.round);
  $("l1-wins").textContent = `${rope.leftWins} / ${rope.rightWins}`;
  $("l1-pulls").textContent = `${rope.leftPulls} / ${rope.rightPulls}`;
  $("l1-commits").textContent = String(commits);
}

function setPlayable(enabled: boolean) {
  for (const id of ["pull-left", "pull-right", "burst-left", "burst-right", "commit-now"]) {
    $<HTMLButtonElement>(id).disabled = !enabled;
  }
}

buildTicks();

async function boot() {
  const contracts = (await (await fetch("/app.json")).json()) as AppContracts;
  const stellarLink = $<HTMLAnchorElement>("stellar-link");
  stellarLink.href = `https://stellar.expert/explorer/testnet/contract/${contracts.home}`;
  const flybyBase = import.meta.env?.VITE_FLYBY ?? "https://flyby.network";
  $<HTMLAnchorElement>("flyby-link").href = `${flybyBase}/explorer/`;

  say("Connecting to Flyby session…");
  const flyby = await openFlyby(GATEWAY, { expect: contracts }).catch((e) => {
    setBadge("offline", "OFFLINE");
    say(whyNot(e, REFUSED, "Could not reach the Flyby session gateway."));
    throw e;
  });

  showBlock(flyby.status.block);
  say("Locating shared rope delegation on Stellar Hub…");
  const held = await flyby.record(contracts.home, ROPE_KEY);
  if (!held) {
    setBadge("offline", "CLOSED");
    say("The shared rope is currently parked on Stellar (not delegated to this session).");
    return;
  }
  await flyby.arrived(held.delegation);

  const seed = loadPlayerSeed(contracts.app);
  const session = new TugSession(flyby, contracts, held.delegation, seed);
  $("s-del").textContent = `#${held.delegation}`;
  $("player-id").textContent = `Player key: ${session.playerAddress.slice(0, 4)}…${session.playerAddress.slice(-4)}`;

  // Prime faucet in background so the very first click is instant
  const fundingPromise = session.ensureFunded().catch((e) => {
    say(whyNot(e, REFUSED));
  });

  const refreshStellar = async () => {
    try {
      const { rope, commits } = await session.readStellar();
      renderStellar(rope, commits);
    } catch (e) {
      console.warn("Stellar read failed", e);
    }
  };

  let claimInFlight = false;
  const tryClaim = async (auto: boolean) => {
    if (claimInFlight || !currentRope) return;
    const { offset } = roundDelta(currentRope);
    if (offset > -ROUND_TARGET && offset < ROUND_TARGET) return;
    const targetRound = currentRope.round;
    if (auto && autoClaimedRound === targetRound) return;
    autoClaimedRound = targetRound;
    claimInFlight = true;
    const winner = offset < 0n ? "SOLAR" : "ORBIT";
    say(`${winner} reached ±20! Scoring round and committing to Stellar…`);
    try {
      const { ms, block } = await session.claimRound();
      showBlock(block);
      $("latency-ms").textContent = `${ms} ms`;
      say(`${winner} won Round ${targetRound + 1n}! Committed to Stellar (${ms} ms on session).`);
      void watcher.again();
      setTimeout(() => void refreshStellar(), 2500);
      setTimeout(() => void refreshStellar(), 7500);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!auto && !/RoundNotWon/.test(msg)) say(whyNot(e, REFUSED));
    } finally {
      claimInFlight = false;
    }
  };

  const watcher = flyby.watch({
    contracts: [engineAddress(contracts.app)],
    read: () => session.readSession(),
    show: ({ rope, block }) => {
      if (!rope) return;
      renderSession(rope, block);
      const { offset } = roundDelta(rope);
      if (offset <= -ROUND_TARGET || offset >= ROUND_TARGET) {
        void tryClaim(true);
      }
    },
    take: (events: StreamEvent[]) => {
      let relevant = false;
      for (const raw of events) {
        showBlock(raw.block);
        const decoded = decodeEvent(raw);
        if (!decoded) continue;
        relevant = true;
        if (decoded.name === "Pulled") {
          const isLeft = decoded.fields.side === SIDE_LEFT;
          recordPullRate(1);
          spawnSpark(isLeft ? "solar" : "orbit", isLeft ? "← SOLAR" : "ORBIT →");
          const who = shortKey(decoded.fields.player);
          const mine = decoded.fields.player.every((b, i) => b === session.player.account.address[i]);
          pushFeed(
            isLeft ? "solar" : "orbit",
            `${isLeft ? "SOLAR" : "ORBIT"} pull by ${mine ? "YOU" : who}`,
            `block #${raw.block}`,
          );
        } else if (decoded.name === "RoundWon") {
          const isLeft = decoded.fields.winner === SIDE_LEFT;
          pushFeed(
            "win",
            `ROUND ${decoded.fields.round} WON BY ${isLeft ? "SOLAR" : "ORBIT"} (${decoded.fields.left_wins}–${decoded.fields.right_wins}) → Stellar commit`,
            `block #${raw.block}`,
          );
          setTimeout(() => void refreshStellar(), 3000);
          setTimeout(() => void refreshStellar(), 8000);
        } else if (decoded.name === "Committed") {
          pushFeed(
            "muted",
            `Checkpoint committed to Stellar (L ${decoded.fields.left_pulls} / R ${decoded.fields.right_pulls})`,
            `block #${raw.block}`,
          );
          setTimeout(() => void refreshStellar(), 3000);
          setTimeout(() => void refreshStellar(), 8000);
        }
      }
      return relevant;
    },
  });

  await Promise.all([watcher.again(), refreshStellar(), fundingPromise]);
  setBadge("online", "LIVE · 10 MS");
  setPlayable(true);
  say("Live! Tap Pull Solar (A), Pull Orbit (D), or Burst ×5 to fire parallel pulls in one block.");

  const doPull = async (side: typeof SIDE_LEFT | typeof SIDE_RIGHT) => {
    inFlight += 1;
    updateCounters();
    try {
      const { ms, block } = await session.pull(side);
      myPulls += 1;
      showBlock(block);
      $("latency-ms").textContent = `${ms} ms`;
      void watcher.again();
    } catch (e) {
      say(whyNot(e, REFUSED));
    } finally {
      inFlight -= 1;
      updateCounters();
    }
  };

  const doBurst = async (side: typeof SIDE_LEFT | typeof SIDE_RIGHT) => {
    const label = side === SIDE_LEFT ? "SOLAR" : "ORBIT";
    inFlight += 5;
    updateCounters();
    say(`Firing 5 parallel ${label} pulls via Sums<Rope>…`);
    try {
      const res = await session.burst(side, 5);
      myPulls += res.succeeded;
      if (res.blocks.length > 0) showBlock(res.blocks[res.blocks.length - 1]!);
      $("latency-ms").textContent = `${res.ms} ms (×${res.succeeded})`;
      const blockSummary =
        res.blocks.length === 1
          ? `all in block #${res.blocks[0]}`
          : res.blocks.length > 1
            ? `blocks #${res.blocks[0]}–#${res.blocks[res.blocks.length - 1]}`
            : "";
      if (res.succeeded > 0) {
        say(`Landed ${res.succeeded}/5 parallel ${label} pulls in ${res.ms} ms (${blockSummary}).`);
      } else if (res.firstError) {
        say(whyNot(res.firstError, REFUSED));
      }
      void watcher.again();
    } catch (e) {
      say(whyNot(e, REFUSED));
    } finally {
      inFlight = Math.max(0, inFlight - 5);
      updateCounters();
    }
  };

  const flash = (id: string) => {
    const btn = $(id);
    btn.classList.add("pressed");
    setTimeout(() => btn.classList.remove("pressed"), 90);
  };

  $("pull-left").addEventListener("click", () => void doPull(SIDE_LEFT));
  $("pull-right").addEventListener("click", () => void doPull(SIDE_RIGHT));
  $("burst-left").addEventListener("click", () => void doBurst(SIDE_LEFT));
  $("burst-right").addEventListener("click", () => void doBurst(SIDE_RIGHT));
  $("claim-round").addEventListener("click", () => void tryClaim(false));

  $("commit-now").addEventListener("click", async () => {
    if (committing) return;
    committing = true;
    const btn = $<HTMLButtonElement>("commit-now");
    btn.disabled = true;
    say("Submitting checkpoint to Stellar Testnet (~5–10s)…");
    try {
      const { txMs, block, stellar } = await session.commitAndAwaitStellar();
      showBlock(block);
      $("latency-ms").textContent = `${txMs} ms`;
      renderStellar(stellar.rope, stellar.commits);
      say(`Checkpoint settled on Stellar Testnet! (Commit #${stellar.commits})`);
    } catch (e) {
      say(whyNot(e, REFUSED));
    } finally {
      committing = false;
      btn.disabled = false;
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
      if ($<HTMLButtonElement>("pull-left").disabled) return;
      flash("pull-left");
      void doPull(SIDE_LEFT);
    } else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
      if ($<HTMLButtonElement>("pull-right").disabled) return;
      flash("pull-right");
      void doPull(SIDE_RIGHT);
    }
  });

  // Periodic Stellar L1 refresh so spectators see commits even without clicking
  setInterval(() => void refreshStellar(), 15_000);
}

void boot();
