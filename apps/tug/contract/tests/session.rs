//! Session tests for TUG: parallel conflict-free pulls in one block, round scoring,
//! Stellar commits, exclusive release, and access control.

use ::tug::{
    record::{Rope, SIDE_LEFT, SIDE_RIGHT},
    Committed, Config, Pulled, RoundWon, TugClient, TugError,
};
use flyby_engine::*;
use thruput_sdk::*;

const HOME: StellarAddress = StellarAddress::Contract([7; 32]);

fn who(name: &str) -> ContractAddress {
    ContractAddress::named(name)
}

fn port() -> FlybyPortClient {
    FlybyPortClient::new(&who("port"))
}

fn tug() -> TugClient {
    TugClient::new(&who("tug"))
}

fn key() -> Key {
    b"rope".as_slice().try_into().unwrap()
}

struct Session(TestEnvironmentHandle);

impl Session {
    fn new() -> Self {
        let env = TestEnvironment::no_cost();
        flyby_port::register_mock_contract(&env).deploy_contract_to(&who("port"));
        ::tug::register_mock_contract(&env).deploy_contract_to(&who("tug"));
        let s = Session(env);
        s.run("operator", || {
            port().initialize(&who("operator"));
            tug().initialize(&Config {
                port: Address::new(who("port")),
                home: HOME,
            });
        })
        .assert_success();
        s.next_block();
        s
    }

    fn run<R: xdr::WriteXDR + 'static>(
        &self,
        caller: &str,
        f: impl FnOnce() -> R + std::panic::UnwindSafe + 'static,
    ) -> TransactResult {
        self.0.transact(|tx| tx.call(&who(caller)).run(f))
    }

    fn next_block(&self) {
        self.0.advance_block();
    }

    fn receive(&self, arrival: u64, app: StellarAddress, rope: Rope) -> TransactResult {
        self.run("operator", move || {
            port().receive(arrival, &who("tug"), &app, key(), rope.to_state(), Data::default())
        })
    }

    fn pull(&self, player: &str, side: u32) -> TransactResult {
        self.run(player, move || tug().pull(1, side))
    }

    fn rope(&self) -> Option<Rope> {
        self.run("alice", || tug().rope(1)).assert_return_as()
    }
}

fn commits(result: &TransactResult) -> Vec<(u64, u64, Rope, bool)> {
    result
        .filter_events::<CommitEvent>(&who("port"))
        .iter()
        .map(|e| {
            let c = e.payload();
            assert_eq!(c.app, HOME);
            let id = e.topic(1).unwrap().as_ref()[24..].try_into().unwrap();
            let state: State = c.state.as_slice().try_into().unwrap();
            let rope = Rope::from_state(&state).unwrap();
            (u64::from_be_bytes(id), c.number, rope, c.release)
        })
        .collect()
}

#[test]
fn parallel_pulls_from_both_teams_land_in_one_block_without_conflict() {
    let s = Session::new();
    s.receive(1, HOME, Rope::new()).assert_success();
    s.next_block();

    // 25 Solar pulls and 5 Orbit pulls across multiple players in the EXACT SAME BLOCK.
    for i in 0..25 {
        let player = if i % 2 == 0 { "alice" } else { "carol" };
        let res = s.pull(player, SIDE_LEFT);
        res.assert_success();
        let evs = res.filter_events::<Pulled>(&who("tug"));
        assert_eq!(evs.len(), 1);
        assert_eq!(evs[0].payload().side, SIDE_LEFT);
    }
    for _ in 0..5 {
        let res = s.pull("bob", SIDE_RIGHT);
        res.assert_success();
        let evs = res.filter_events::<Pulled>(&who("tug"));
        assert_eq!(evs.len(), 1);
        assert_eq!(evs[0].payload().side, SIDE_RIGHT);
    }
    s.next_block();

    let state = s.rope().unwrap();
    assert_eq!((state.left_pulls, state.right_pulls), (25, 5));
    assert_eq!(state.winner(), Some(SIDE_LEFT));

    // Claiming the round scores Solar +1, advances round to 1, resets baselines, and commits to Stellar.
    let won = s.run("alice", || tug().claim_round(1));
    won.assert_success();
    let evs = won.filter_events::<RoundWon>(&who("tug"));
    assert_eq!(evs.len(), 1);
    assert_eq!((evs[0].payload().round, evs[0].payload().winner), (1, SIDE_LEFT));

    let committed = commits(&won);
    assert_eq!(committed.len(), 1);
    assert_eq!(committed[0].0, 1);
    assert_eq!(committed[0].1, 1);
    assert!(!committed[0].3);
    assert_eq!(
        (
            committed[0].2.round,
            committed[0].2.left_wins,
            committed[0].2.right_wins,
            committed[0].2.round_base_left,
            committed[0].2.round_base_right,
        ),
        (1, 1, 0, 25, 5)
    );
    s.next_block();

    // Immediate second claim must abort because round baselines reset.
    let dup = s.run("alice", || tug().claim_round(1));
    assert_eq!(dup.assert_abort_as::<TugError>(), TugError::RoundNotWon);
}

#[test]
fn mid_round_commit_is_exclusive_with_pulls_in_the_same_block() {
    for pull_first in [true, false] {
        let s = Session::new();
        s.receive(1, HOME, Rope::new()).assert_success();
        s.next_block();
        s.pull("alice", SIDE_LEFT).assert_success();
        s.next_block();

        if pull_first {
            s.pull("bob", SIDE_RIGHT).assert_success();
            assert!(!s.run("alice", || tug().commit(1)).is_success());
        } else {
            let saved = s.run("alice", || tug().commit(1));
            saved.assert_success();
            assert_eq!(saved.filter_events::<Committed>(&who("tug")).len(), 1);
            assert_eq!(commits(&saved)[0].2.left_pulls, 1);
            assert!(!s.pull("bob", SIDE_RIGHT).is_success());
            s.next_block();
            s.pull("bob", SIDE_RIGHT).assert_success();
        }
        s.next_block();

        let saved = s.run("alice", || tug().commit(1));
        saved.assert_success();
        let committed = &commits(&saved)[0].2;
        assert_eq!((committed.left_pulls, committed.right_pulls), (1, 1));
    }
}

#[test]
fn release_sends_final_state_home_and_blocks_further_pulls() {
    let s = Session::new();
    s.receive(1, HOME, Rope::new()).assert_success();
    s.next_block();
    s.pull("alice", SIDE_LEFT).assert_success();
    s.pull("bob", SIDE_RIGHT).assert_success();
    s.next_block();

    // Non-operator cannot release the shared room.
    let denied = s.run("alice", || FlybyAppClient::new(&who("tug")).flyby_release(1));
    assert_eq!(denied.assert_abort_as::<TugError>(), TugError::NotAllowed);
    s.next_block();

    // Operator releases; a pull in the same block is rejected rather than lost.
    let gone = s.run("operator", || FlybyAppClient::new(&who("tug")).flyby_release(1));
    gone.assert_success();
    assert!(!s.pull("alice", SIDE_LEFT).is_success());
    let committed = commits(&gone);
    assert_eq!(committed.len(), 1);
    assert!(committed[0].3);
    assert_eq!((committed[0].2.left_pulls, committed[0].2.right_pulls), (1, 1));

    s.next_block();
    assert_eq!(s.rope(), None);
    assert_eq!(
        s.pull("alice", SIDE_LEFT).assert_abort_as::<TugError>(),
        TugError::NotHere
    );
}

#[test]
fn rejects_strangers_and_bad_sides() {
    let s = Session::new();
    let stranger = StellarAddress::Contract([9; 32]);
    assert_eq!(
        s.receive(1, stranger, Rope::new()).assert_abort_as::<TugError>(),
        TugError::Stranger
    );
    s.next_block();
    s.receive(1, HOME, Rope::new()).assert_success();
    s.next_block();

    assert_eq!(
        s.pull("alice", 2).assert_abort_as::<TugError>(),
        TugError::BadSide
    );
    assert_eq!(
        s.run("alice", || tug().claim_round(1)).assert_abort_as::<TugError>(),
        TugError::RoundNotWon
    );
}
