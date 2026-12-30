import { Rope } from './types.js';
import { Result, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef } from '@stellar/stellar-sdk/contract';
import { Address } from '@stellar/stellar-sdk';
export interface Client {
    /**
     * Hands the shared rope to a Flyby session. The hub refuses if already delegated.
     */
    open(args: {
        operator: number;
        engine_app: Uint8Array;
    }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
    /**
     * The rope state as Stellar knows it: the latest committed state while on a session,
     * or the stored state when home.
     */
    rope(options?: MethodOptions): Promise<AssembledTransaction<Result<Rope, Error>>>;
    /**
     * Asks the session to release the rope back to Stellar.
     */
    close(options?: MethodOptions): Promise<AssembledTransaction<number>>;
    /**
     * Recovers the last committed rope state if the session did not answer `close`.
     */
    rollback(options?: MethodOptions): Promise<AssembledTransaction<Result<Rope, Error>>>;
    /**
     * Invariant enforced by the Stellar hub before every commit and release.
     * Never calls `extend_ttl` so operator commits stay within the 1 XLM budget.
     */
    flyby_check(args: {
        key: Uint8Array;
        old: Uint8Array;
        new: Uint8Array;
    }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
    /**
     * Stores the final rope state when the hub releases the delegation.
     * Never calls `extend_ttl` so operator commits stay within the 1 XLM budget.
     */
    flyby_undelegate(args: {
        key: Uint8Array;
        state: Uint8Array;
    }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
}
export declare class Client extends ContractClient {
    readonly options: ContractClientOptions;
    constructor(options: ContractClientOptions);
    static deploy<T = Client>(args: {
        hub: string | Address;
        owner: string | Address;
    }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & {
        salt?: Uint8Array;
        address?: string;
    } & ({
        wasmHash: Uint8Array | string;
        format?: "hex" | "base64";
        externalRef?: never;
    } | {
        externalRef: ExternalExecutableRef;
        wasmHash?: never;
        format?: never;
    })): Promise<AssembledTransaction<T>>;
    readonly fromJson: {
        open: (json: string) => AssembledTransaction<bigint>;
        rope: (json: string) => AssembledTransaction<Result<Rope, Error>>;
        close: (json: string) => AssembledTransaction<number>;
        rollback: (json: string) => AssembledTransaction<Result<Rope, Error>>;
        flyby_check: (json: string) => AssembledTransaction<Result<null, Error>>;
        flyby_undelegate: (json: string) => AssembledTransaction<Result<null, Error>>;
    };
    /** @deprecated Use fromJson instead. */
    readonly fromJSON: {
        open: (json: string) => AssembledTransaction<bigint>;
        rope: (json: string) => AssembledTransaction<Result<Rope, Error>>;
        close: (json: string) => AssembledTransaction<number>;
        rollback: (json: string) => AssembledTransaction<Result<Rope, Error>>;
        flyby_check: (json: string) => AssembledTransaction<Result<null, Error>>;
        flyby_undelegate: (json: string) => AssembledTransaction<Result<null, Error>>;
    };
}
