# TUG — Realtime Multiplayer Tug-of-War on Stellar + Flyby

**Live app:** https://flyby-tug.vercel.app  
**Stellar Testnet contract (`flyby_tug`):** [`CDQ5ZT5LY7VFOEA7KLFUC3FUST33NZG6EA3PJGH7TOLPQHQO5CUAYT7F`](https://stellar.expert/explorer/testnet/contract/CDQ5ZT5LY7VFOEA7KLFUC3FUST33NZG6EA3PJGH7TOLPQHQO5CUAYT7F)  
**Flyby / Project Thruput session contract (`tug`):** `6wQvu5ca6VuFddV2PNxoQUPeFUXx48qHtQoNwrrgWXr7`  
**Public Flyby gateway:** `https://session.flyby.network` (Hub `CAMH6WV4EAWIS3O3Y2EBAE6TQQX2VIJYSIU6L54PXSZ4TF5AXZZMELBM`, Operator `1`)

> **Notice:** Test money on Stellar testnet; users trust the session operator (no fraud proofs).

## What It Is

**TUG** is a shared, realtime multiplayer tug-of-war built on **Stellar** and **Flyby / Project Thruput**. Every visitor opens the page and joins the same live on-chain rope immediately — no wallet setup, no popups, no waiting between turns:

- **Conflict-free parallel pulls in ~10 ms blocks:** Pulls update a shared `Sums<Rope>` record on the Project Thruput session (`apps/tug/contract/src/lib.rs`). Any number of players on **Solar** (left, key `A` / `←`) and **Orbit** (right, key `D` / `→`) can pull simultaneously — or hit **Burst ×5** to fire 5 parallel signed transactions into the exact same block without write contention.
- **Live multiplayer sync via SSE:** Every `pull`, `claim_round`, and `commit` emits typed Thruput events (`Pulled`, `RoundWon`, `Committed`), streamed live to all connected browsers via `flyby.watch`.
- **Stellar L1 settlement with `flyby_check` invariants:** Both contracts compile the exact same `Rope` record (`apps/tug/stellar/src/record.rs`). When a team pulls a **±20 net lead**, `claim_round` scores the round, advances monotonic round baselines, and commits straight to Stellar Testnet (players can also checkpoint mid-round at any time). On every commit and release, Stellar's `Tug::flyby_check` enforces:
  - cumulative `left_pulls`, `right_pulls`, `left_wins`, `right_wins`, `round`, and round baselines never decrease,
  - `round_base_left <= left_pulls` and `round_base_right <= right_pulls`,
  - `left_wins + right_wins == round`,
  - hub callbacks (`flyby_check`, `flyby_undelegate`) never extend instance TTL so commits stay inside the operator's 1 XLM budget.

## Architecture

```
apps/tug/
├── stellar/src/
│   ├── record.rs   # Shared Rope record (44 bytes), ROUND_TARGET=20, valid_transition()
│   ├── lib.rs      # Soroban contract: open/close/rollback on b"rope", flyby_check, flyby_undelegate
│   └── test.rs     # 4 Stellar TestHub tests (roundtrip, invalid transitions + rollback, auth, TTL budget)
├── contract/
│   ├── src/lib.rs  # Thruput contract: Sums<Rope> pulls, claim_round, commit, Pulled/RoundWon/Committed events
│   └── tests/session.rs # 4 Thruput session tests (30 same-block parallel pulls, exclusive commit/release, errors)
├── deploy.ts       # Deploys both contracts and locks shared b"rope" delegation via Flyby launch
└── src/
    ├── trip.ts     # Session wallet, faucet funding, burst ×5 parallel calls, Stellar L1 reader
    ├── main.ts     # Live SVG rope physics, SSE event stream, auto round claim, telemetry
    └── style.css   # Editorial arcade UI
```

## Run & Test Locally

Requires Linux/macOS (or WSL Ubuntu on Windows), Node `>= 22.18`, Rust (`wasm32v1-none`), and `stellar` CLI `>= 30`.

```sh
npm install
npm run setup          # installs thruput 0.49.1 into .tools/bin
npm run contracts      # builds flyby_tug.wasm + tug.rv32a and regenerates TS bindings
npm run check          # TypeScript check across contracts + client

# Run both Rust contract test suites
(cd stellar && cargo test -p flyby-tug)
(cd engine && cargo test -p tug)

# Deploy to the public Flyby testnet session and start local Vite dev server
npm run dev
```

## Deploy Your Own Instance

```sh
cd apps/tug
node deploy.ts --gateway https://session.flyby.network --dir data/online --out data/online/app.json --replace
VITE_GATEWAY=https://session.flyby.network VITE_FLYBY=https://flyby.network npm run build
cp data/online/app.json dist/app.json
```

Serve `apps/tug/dist/` on any static HTTPS host (keep `data/online/` private — it holds your deployment keys and is gitignored).

## License

Apache-2.0
