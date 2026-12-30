//! The shared Tug-of-War record that moves between Stellar and a Flyby session.
//! Both contracts compile this file so encoding and invariants cannot drift.

/// Net pull advantage required to win a round.
pub const ROUND_TARGET: u64 = 20;

/// Side identifiers used in pulls and round-win events.
pub const SIDE_LEFT: u32 = 0;
pub const SIDE_RIGHT: u32 = 1;

super::record! {
    pub struct Rope {
        /// Completed rounds so far (always equals left_wins + right_wins).
        pub round: u32,
        /// Cumulative pulls for Solar (left). Monotonically non-decreasing.
        pub left_pulls: u64,
        /// Cumulative pulls for Orbit (right). Monotonically non-decreasing.
        pub right_pulls: u64,
        /// Rounds won by Solar (left).
        pub left_wins: u32,
        /// Rounds won by Orbit (right).
        pub right_wins: u32,
        /// Cumulative left_pulls snapshot when the current round began.
        pub round_base_left: u64,
        /// Cumulative right_pulls snapshot when the current round began.
        pub round_base_right: u64,
    }
}

impl Rope {
    pub fn new() -> Self {
        Self {
            round: 0,
            left_pulls: 0,
            right_pulls: 0,
            left_wins: 0,
            right_wins: 0,
            round_base_left: 0,
            round_base_right: 0,
        }
    }

    /// Adds a single pull delta for `Sums<Rope>` conflict-free parallel execution.
    pub fn add_pull(&mut self, side: u32) {
        if side == SIDE_LEFT {
            self.left_pulls = self.left_pulls.saturating_add(1);
        } else if side == SIDE_RIGHT {
            self.right_pulls = self.right_pulls.saturating_add(1);
        }
    }

    /// Pulls accumulated in the current round for (left, right).
    pub fn round_pulls(&self) -> (u64, u64) {
        (
            self.left_pulls.saturating_sub(self.round_base_left),
            self.right_pulls.saturating_sub(self.round_base_right),
        )
    }

    /// Returns the winning side if either team holds a lead of at least `ROUND_TARGET`.
    pub fn winner(&self) -> Option<u32> {
        let (left, right) = self.round_pulls();
        if left >= right.saturating_add(ROUND_TARGET) {
            Some(SIDE_LEFT)
        } else if right >= left.saturating_add(ROUND_TARGET) {
            Some(SIDE_RIGHT)
        } else {
            None
        }
    }

    /// Applies a round win if `ROUND_TARGET` has been reached, advancing the round
    /// and resetting the current-round baselines monotonically.
    pub fn apply_round_win(&mut self) -> Option<u32> {
        let winner = self.winner()?;
        if winner == SIDE_LEFT {
            self.left_wins = self.left_wins.saturating_add(1);
        } else {
            self.right_wins = self.right_wins.saturating_add(1);
        }
        self.round = self.round.saturating_add(1);
        self.round_base_left = self.left_pulls;
        self.round_base_right = self.right_pulls;
        Some(winner)
    }

    /// Stellar L1 transition rule checked in `flyby_check` on every commit and release.
    pub fn valid_transition(old: &Self, new: &Self) -> bool {
        let wins_sum = u64::from(new.left_wins) + u64::from(new.right_wins);
        new.left_pulls >= old.left_pulls
            && new.right_pulls >= old.right_pulls
            && new.left_wins >= old.left_wins
            && new.right_wins >= old.right_wins
            && new.round >= old.round
            && new.round_base_left >= old.round_base_left
            && new.round_base_right >= old.round_base_right
            && new.round_base_left <= new.left_pulls
            && new.round_base_right <= new.right_pulls
            && wins_sum == u64::from(new.round)
    }
}
