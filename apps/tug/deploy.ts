// Deploys TUG on Stellar Testnet and on a Flyby session, then locks the shared
// `rope` record so every visitor joins the live multiplayer tug-of-war immediately.

import { gas } from "@flyby/sdk";
import { Client as Home } from "@flyby/sdk/bindings/stellar/tug/index.js";
import { launch } from "../launch.ts";
import { Tug } from "./src/tug.ts";

await launch({
  stellar: "flyby_tug",
  engine: "tug.rv32a",
  Home,
  initialize: (at, { port, home }) =>
    Tug.v0_1.initialize.invocation(at, gas(), { config: { port, home } }),
  join: (home, session) => home.open(session),
  lends: { key: "rope", close: (home) => home.close(), rollback: (home) => home.rollback() },
});
