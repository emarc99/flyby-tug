//! Tug on Stellar: locks one shared rope record (`b"rope"`) for a Flyby session
//! where players pull in parallel at ~10 ms blocks, and enforces monotonic state
//! transitions on every commit and release via `flyby_check`.
#![no_std]

use flyby_stellar::{record, HubClient};
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Bytes, BytesN, Env};

pub mod record;
use record::Rope;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    BadState = 1,
    NotAllowed = 2,
    InvalidTransition = 3,
}

#[contracttype]
enum Key {
    Hub,
    Owner,
    Rope,
}

#[contract]
pub struct Tug;

#[contractimpl]
impl Tug {
    pub fn __constructor(env: Env, hub: Address, owner: Address) {
        env.storage().instance().set(&Key::Hub, &hub);
        env.storage().instance().set(&Key::Owner, &owner);
    }

    /// Hands the shared rope to a Flyby session. The hub refuses if already delegated.
    pub fn open(env: Env, operator: u32, engine_app: BytesN<32>) -> u64 {
        only_owner(&env);
        hub(&env).delegate_checked(
            &env.current_contract_address(),
            &rope_key(&env),
            &stored(&env).to_state(&env),
            &operator,
            &engine_app,
            &Bytes::new(&env),
        )
    }

    /// Asks the session to release the rope back to Stellar.
    pub fn close(env: Env) -> u32 {
        only_owner(&env);
        hub(&env).request_undelegation(&env.current_contract_address(), &rope_key(&env))
    }

    /// Recovers the last committed rope state if the session did not answer `close`.
    pub fn rollback(env: Env) -> Result<Rope, Error> {
        only_owner(&env);
        let state = hub(&env).rollback(&env.current_contract_address(), &rope_key(&env));
        let rope = decode(&state)?;
        env.storage().persistent().set(&Key::Rope, &rope);
        Ok(rope)
    }

    /// The rope state as Stellar knows it: the latest committed state while on a session,
    /// or the stored state when home.
    pub fn rope(env: Env) -> Result<Rope, Error> {
        match hub(&env).record(&env.current_contract_address(), &rope_key(&env)) {
            Some(record) => decode(&record.state),
            None => Ok(stored(&env)),
        }
    }

    /// Invariant enforced by the Stellar hub before every commit and release.
    /// Never calls `extend_ttl` so operator commits stay within the 1 XLM budget.
    pub fn flyby_check(_env: Env, _key: Bytes, old: Bytes, new: Bytes) -> Result<(), Error> {
        let old = decode(&old)?;
        let new = decode(&new)?;
        if !Rope::valid_transition(&old, &new) {
            return Err(Error::InvalidTransition);
        }
        Ok(())
    }

    /// Stores the final rope state when the hub releases the delegation.
    /// Never calls `extend_ttl` so operator commits stay within the 1 XLM budget.
    pub fn flyby_undelegate(env: Env, key: Bytes, state: Bytes) -> Result<(), Error> {
        only_hub(&env);
        if key != rope_key(&env) {
            return Err(Error::BadState);
        }
        let rope = decode(&state)?;
        env.storage().persistent().set(&Key::Rope, &rope);
        Ok(())
    }
}

fn rope_key(env: &Env) -> Bytes {
    Bytes::from_slice(env, b"rope")
}

fn only_owner(env: &Env) {
    let owner: Address = env.storage().instance().get(&Key::Owner).unwrap();
    owner.require_auth();
}

/// For hub callbacks only — intentionally does not renew instance TTL.
fn only_hub(env: &Env) {
    let hub: Address = env.storage().instance().get(&Key::Hub).unwrap();
    hub.require_auth();
}

/// For user/owner calls — renews instance TTL for 30 days.
fn hub(env: &Env) -> HubClient<'_> {
    let storage = env.storage().instance();
    storage.extend_ttl(518_400 / 2, 518_400);
    let address: Address = storage.get(&Key::Hub).unwrap();
    HubClient::new(env, &address)
}

fn stored(env: &Env) -> Rope {
    env.storage()
        .persistent()
        .get(&Key::Rope)
        .unwrap_or_else(Rope::new)
}

fn decode(state: &Bytes) -> Result<Rope, Error> {
    Rope::from_state(state).ok_or(Error::BadState)
}

#[cfg(test)]
mod test;
