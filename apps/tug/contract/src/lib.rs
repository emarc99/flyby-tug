//! The Project Thruput session half of TUG: a realtime multiplayer on-chain Tug-of-War.
//! Pulls use `Sums<Rope>` so dozens of players on both teams can pull in the exact same
//! ~10 ms block without conflict, then commit round wins directly back to Stellar.
#![cfg_attr(not(feature = "dev"), no_std)]

use flyby_engine::*;
use thruput_sdk::storage::{Deletable, Map, Node, Value};
use thruput_sdk::*;

#[path = "../../stellar/src/record.rs"]
pub mod record;
use record::{Rope, SIDE_LEFT, SIDE_RIGHT};

thruput_sdk::declare_mock_contract!();

#[contract_exception]
pub enum TugError {
    AlreadyInitialized = 1,
    /// The record came from a contract other than TUG on Stellar.
    Stranger = 2,
    NotAllowed = 3,
    NotHere = 4,
    BadState = 5,
    /// Side must be 0 (Solar / left) or 1 (Orbit / right).
    BadSide = 6,
    /// Neither side has reached the net pull advantage required to claim a round.
    RoundNotWon = 7,
}

#[contract_type]
#[cfg_attr(feature = "dev", derive(Debug))]
pub struct Config {
    pub port: Address<FlybyPortClient>,
    /// The TUG contract on Stellar.
    pub home: StellarAddress,
}

/// Emitted on every pull so all connected browsers animate the rope live via SSE.
#[derive(Event, Clone, Debug)]
pub struct Pulled {
    #[topic]
    pub delegation: u64,
    pub side: u32,
    pub player: ContractAddress,
}

/// Emitted when a round reaches `ROUND_TARGET` net pulls and commits to Stellar.
#[derive(Event, Clone, Debug)]
pub struct RoundWon {
    #[topic]
    pub delegation: u64,
    pub round: u32,
    pub winner: u32,
    pub left_wins: u32,
    pub right_wins: u32,
    pub left_pulls: u64,
    pub right_pulls: u64,
}

/// Emitted on an explicit mid-round checkpoint to Stellar.
#[derive(Event, Clone, Debug)]
pub struct Committed {
    #[topic]
    pub delegation: u64,
    pub round: u32,
    pub left_pulls: u64,
    pub right_pulls: u64,
}

#[thruput_sdk::storage]
#[cfg_attr(feature = "dev", derive(Debug))]
pub struct Tug {
    config: Value<Config>,
    active: Map<u64, Value<bool>>,
    ropes: Map<u64, Node<Sums<Rope>>>,
}

impl Tug {
    fn is_active(&self, delegation: u64) -> bool {
        self.active
            .at(&delegation)
            .try_get()
            .none_if_missing()
            .unwrap_or(false)
    }

    fn require_active(&self, delegation: u64) {
        ensure(self.is_active(delegation), TugError::NotHere);
    }
}

#[contract(throws = TugError, emits(Pulled, RoundWon, Committed))]
impl Tug {
    pub fn initialize(&mut self, config: &Config) {
        ensure(
            self.config.try_get().none_if_missing().is_none(),
            TugError::AlreadyInitialized,
        );
        self.config.set_exclusive(config);
    }

    /// Current rope state on the session, or None if not active.
    pub fn rope(&self, delegation: u64) -> Option<Rope> {
        self.is_active(delegation)
            .then(|| self.ropes.at(&delegation).get())
    }

    /// Pulls the rope toward Solar (`side = 0`) or Orbit (`side = 1`).
    /// Conflict-free via `Sums<Rope>`: any number of pulls from any players land in one block.
    pub fn pull(&mut self, delegation: u64, side: u32) {
        ensure(side == SIDE_LEFT || side == SIDE_RIGHT, TugError::BadSide);
        self.require_active(delegation);
        self.ropes
            .at_mut(&delegation)
            .add(|rope| rope.add_pull(side));
        log_event(&Pulled {
            delegation,
            side,
            player: get_caller(),
        });
    }

    /// Scores a completed round (`|round_left - round_right| >= ROUND_TARGET`),
    /// resets round baselines monotonically, and commits the result to Stellar.
    pub fn claim_round(&mut self, delegation: u64) {
        self.require_active(delegation);
        let port = self.config.get().port;
        let mut rope = self.ropes.at(&delegation).get();
        let winner = rope.apply_round_win().or_throw(TugError::RoundNotWon);
        let state = rope.to_state();
        // Exclusive rewrite so no concurrent pull in this block is lost or omitted from the commit.
        self.ropes.at_mut(&delegation).delete_exclusive();
        self.ropes.at_mut(&delegation).add(|sums| *sums = rope.clone());
        port.client().commit(delegation, state);
        log_event(&RoundWon {
            delegation,
            round: rope.round,
            winner,
            left_wins: rope.left_wins,
            right_wins: rope.right_wins,
            left_pulls: rope.left_pulls,
            right_pulls: rope.right_pulls,
        });
    }

    /// Checkpoints the live session rope state to Stellar without waiting for a round win.
    pub fn commit(&mut self, delegation: u64) {
        self.require_active(delegation);
        let port = self.config.get().port;
        let rope = self.ropes.at(&delegation).get();
        let state = rope.to_state();
        // Exclusive rewrite so any pull in this block retries in the next rather than being skipped.
        self.ropes.at_mut(&delegation).delete_exclusive();
        self.ropes.at_mut(&delegation).add(|sums| *sums = rope.clone());
        port.client().commit(delegation, state);
        log_event(&Committed {
            delegation,
            round: rope.round,
            left_pulls: rope.left_pulls,
            right_pulls: rope.right_pulls,
        });
    }
}

#[contract]
impl FlybyApp for Tug {
    fn flyby_receive(
        &mut self,
        delegation: u64,
        app: &StellarAddress,
        _key: Key,
        state: State,
        _data: Data,
    ) {
        let config = self.config.get();
        ensure(config.port == get_caller(), TugError::NotAllowed);
        ensure(*app == config.home, TugError::Stranger);
        let rope = Rope::from_state(&state).or_throw(TugError::BadState);
        self.active.at_mut(&delegation).set_exclusive(&true);
        self.ropes.at_mut(&delegation).add(|sums| *sums = rope);
    }

    fn flyby_release(&mut self, delegation: u64) {
        let port = self.config.get().port;
        ensure(get_caller() == port.client().operator(), TugError::NotAllowed);
        self.require_active(delegation);
        let state = self.ropes.at(&delegation).get().to_state();
        // Exclusive delete so no pull in this block is lost.
        self.ropes.at_mut(&delegation).delete_exclusive();
        self.active.at_mut(&delegation).delete_exclusive();
        port.client().release(delegation, state);
    }
}
