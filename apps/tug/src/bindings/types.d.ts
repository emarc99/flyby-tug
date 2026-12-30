/**
* Error Enum: Error
*/
export declare const Error: {
    1: {
        message: string;
    };
    2: {
        message: string;
    };
    3: {
        message: string;
    };
};
/**
 * Struct: Rope
 */
export interface Rope {
    /**
     * Cumulative pulls for Solar (left). Monotonically non-decreasing.
     */
    left_pulls: bigint;
    /**
     * Rounds won by Solar (left).
     */
    left_wins: number;
    /**
     * Cumulative pulls for Orbit (right). Monotonically non-decreasing.
     */
    right_pulls: bigint;
    /**
     * Rounds won by Orbit (right).
     */
    right_wins: number;
    /**
     * Completed rounds so far (always equals left_wins + right_wins).
     */
    round: number;
    /**
     * Cumulative left_pulls snapshot when the current round began.
     */
    round_base_left: bigint;
    /**
     * Cumulative right_pulls snapshot when the current round began.
     */
    round_base_right: bigint;
}
