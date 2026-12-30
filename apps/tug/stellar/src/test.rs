extern crate std;

use super::*;
use flyby_hub::testutils::TestHub;
use soroban_sdk::testutils::{storage::Instance as _, Address as _, Ledger as _};

fn world() -> (Env, TestHub, TugClient<'static>) {
    let chain = Env::default();
    chain.mock_all_auths();
    let hub = TestHub::new(&chain);
    let owner = Address::generate(&chain);
    let tug = chain.register(Tug, (hub.hub.address.clone(), owner));
    let tug = TugClient::new(&chain, &tug);
    (chain, hub, tug)
}

fn encoded(chain: &Env, rope: &Rope) -> Bytes {
    rope.to_state(chain)
}

#[test]
fn rope_goes_out_commits_round_and_comes_home() {
    let (chain, hub, tug) = world();
    let key = Bytes::from_slice(&chain, b"rope");
    let id = tug.open(&hub.operator, &BytesN::from_array(&chain, &[9; 32]));

    let mut r1 = Rope::new();
    r1.left_pulls = 24;
    r1.right_pulls = 4;
    assert_eq!(r1.apply_round_win(), Some(record::SIDE_LEFT));
    assert_eq!((r1.round, r1.left_wins, r1.right_wins), (1, 1, 0));

    assert!(hub.commit(&tug.address, &key, id, 1, &encoded(&chain, &r1), false, None));
    assert_eq!(tug.rope(), r1);

    let mut r2 = r1.clone();
    r2.left_pulls = 27;
    r2.right_pulls = 9;
    assert!(hub.commit(&tug.address, &key, id, 2, &encoded(&chain, &r2), true, None));
    assert_eq!(tug.rope(), r2);
}

#[test]
fn invalid_transitions_are_refused_and_rollback_recovers_last_good() {
    let (chain, hub, tug) = world();
    let key = Bytes::from_slice(&chain, b"rope");
    let id = tug.open(&hub.operator, &BytesN::from_array(&chain, &[9; 32]));

    let mut good = Rope::new();
    good.left_pulls = 25;
    good.right_pulls = 5;
    assert_eq!(good.apply_round_win(), Some(record::SIDE_LEFT));
    assert!(hub.commit(&tug.address, &key, id, 1, &encoded(&chain, &good), false, None));

    // Pulls going down
    let mut lower_pulls = good.clone();
    lower_pulls.left_pulls = 24;
    assert!(!hub.commit(&tug.address, &key, id, 2, &encoded(&chain, &lower_pulls), false, None));

    // Round counter out of sync with wins
    let mut fake_round = good.clone();
    fake_round.round = 2;
    assert!(!hub.commit(&tug.address, &key, id, 2, &encoded(&chain, &fake_round), false, None));

    // Baseline exceeding total pulls
    let mut bad_base = good.clone();
    bad_base.round_base_left = 26;
    assert!(!hub.commit(&tug.address, &key, id, 2, &encoded(&chain, &bad_base), false, None));

    // Malformed state bytes
    assert!(!hub.commit(&tug.address, &key, id, 2, &Bytes::from_array(&chain, &[0; 9]), false, None));

    assert_eq!(tug.rope(), good);

    // Owner can roll back to the last valid committed state if the session disappears
    let ready = tug.close();
    chain.ledger().set_sequence_number(ready);
    assert_eq!(tug.rollback(), good);
}

#[test]
fn only_the_hub_brings_the_rope_home() {
    let (chain, _, tug) = world();
    chain.set_auths(&[]);
    let mut forged = Rope::new();
    forged.left_pulls = 99;
    let res = tug.try_flyby_undelegate(&Bytes::from_slice(&chain, b"rope"), &encoded(&chain, &forged));
    assert!(res.is_err());
    assert_eq!(tug.rope(), Rope::new());
}

/// An operator pays at most 1 XLM for a commit, so hub callbacks must never extend instance TTL.
#[test]
fn what_the_hub_calls_keeps_the_contract_no_longer() {
    let (chain, hub, tug) = world();
    let key = Bytes::from_slice(&chain, b"rope");
    let id = tug.open(&hub.operator, &BytesN::from_array(&chain, &[9; 32]));
    let lives = || {
        let read = || chain.storage().instance().get_ttl();
        chain.as_contract(&tug.address, read)
    };
    chain.ledger().with_mut(|l| {
        l.min_persistent_entry_ttl = 518_400;
        l.sequence_number += 400_000;
    });
    let left = lives();
    assert!(left < 518_400 / 2);

    let mut r1 = Rope::new();
    r1.left_pulls = 5;
    let mut r2 = r1.clone();
    r2.right_pulls = 7;

    assert!(hub.commit(&tug.address, &key, id, 1, &encoded(&chain, &r1), false, None));
    assert!(hub.commit(&tug.address, &key, id, 2, &encoded(&chain, &r2), true, None));
    assert_eq!(lives(), left);
}
