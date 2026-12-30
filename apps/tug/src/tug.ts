// Generated from tug.rv32a - FlybyApp interface v0.1.0
// Generated from tug.rv32a - Tug interface v0.1.0
// DO NOT EDIT. Re-run codegen to update.

import * as __gh_protocol from "@thruputchain/protocol";
import * as __gh_protocol_utils from "@thruputchain/protocol/utils";
import * as __gh_contract_spec from "@thruputchain/contract-spec";
import * as __gh_client_contract from "@thruputchain/client/contract";

const __gh_s = __gh_contract_spec.contractSpecString;

const __gh_entrypoints = {
  FlybyApp: {
    v0_1: {
      flybyReceive: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("cfeea54a3b0857b7")),
      flybyRelease: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("309a240177029fe7")),
    },
  },
  Tug: {
    v0_1: {
      claimRound: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("8b4a43578b0ba6d1")),
      commit: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("f9b52f0110bed3ae")),
      initialize: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("526b2ba9498d7778")),
      pull: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("2c7fd92745fb2415")),
      rope: __gh_protocol.contractEntrypointID(__gh_protocol_utils.fromHex("f61b3e97d18bb90d")),
    },
  },
} as const;

export namespace flyby_engine {

  export namespace v0_1 {

    export type StellarAddress =
      { case: "Account"; value: readonly [__gh_client_contract.FixedBytes<32>] }
      | { case: "Contract"; value: readonly [__gh_client_contract.FixedBytes<32>] };
  }
}

export namespace tug {

  export namespace v0_1 {

    export interface Config { "port": __gh_protocol.ContractAddress; "home": __gh_codegen.flyby_engine$v0_1$StellarAddress; }

    export type TugError = 1n | 2n | 3n | 4n | 5n | 6n | 7n;

    export interface Committed extends __gh_client_contract.DecodedContractEvent<
      "Committed",
      { "delegation": bigint },
      { "round": bigint; "left_pulls": bigint; "right_pulls": bigint }
    > {}

    export interface CommittedFilter {
      "delegation"?: __gh_client_contract.ContractEventFilterValue<bigint>;
    }

    export interface Pulled extends __gh_client_contract.DecodedContractEvent<
      "Pulled",
      { "delegation": bigint },
      { "side": bigint; "player": __gh_protocol.ContractAddress }
    > {}

    export interface PulledFilter {
      "delegation"?: __gh_client_contract.ContractEventFilterValue<bigint>;
    }

    export interface RoundWon extends __gh_client_contract.DecodedContractEvent<
      "RoundWon",
      { "delegation": bigint },
      { "round": bigint; "winner": bigint; "left_wins": bigint; "right_wins": bigint; "left_pulls": bigint; "right_pulls": bigint }
    > {}

    export interface RoundWonFilter {
      "delegation"?: __gh_client_contract.ContractEventFilterValue<bigint>;
    }

    export namespace record {

      export interface Rope { "round": bigint; "left_pulls": bigint; "right_pulls": bigint; "left_wins": bigint; "right_wins": bigint; "round_base_left": bigint; "round_base_right": bigint; }
    }
  }
}

export namespace FlybyApp {

  export namespace v0_1 {

    export interface FlybyReceiveArgs {
      delegation: bigint;
      app: __gh_codegen.flyby_engine$v0_1$StellarAddress;
      key: globalThis.Uint8Array;
      state: globalThis.Uint8Array;
      data: globalThis.Uint8Array;
    }
    export type FlybyReceiveResult = void;

    export interface FlybyReleaseArgs {
      delegation: bigint;
    }
    export type FlybyReleaseResult = void;

    export type DeclaredException = never;
    export type Exception = __gh_client_contract.ContractException<DeclaredException>;
  }
}

export namespace Tug {

  export namespace v0_1 {

    export interface ClaimRoundArgs {
      delegation: bigint;
    }
    export type ClaimRoundResult = void;

    export interface CommitArgs {
      delegation: bigint;
    }
    export type CommitResult = void;

    export interface InitializeArgs {
      config: __gh_codegen.tug$v0_1$Config;
    }
    export type InitializeResult = void;

    export interface PullArgs {
      delegation: bigint;
      side: bigint;
    }
    export type PullResult = void;

    export interface RopeArgs {
      delegation: bigint;
    }
    export type RopeResult = __gh_codegen.tug$v0_1$record$Rope | null;

    export type DeclaredException =
      {
        kind: "declared";
        name: "TugError";
        selector: 0x169ebbf943c7c369n;
        value: __gh_codegen.tug$v0_1$TugError;
      };
    export type Exception = __gh_client_contract.ContractException<DeclaredException>;
  }
}

export const spec: __gh_client_contract.ContractSpec = {
  interfaces: [
    {
      name: __gh_s("FlybyApp"),
      vers: __gh_s("0.1.0"),
      throws: [
      ],
      methods: [
        {
          name: __gh_s("flyby_receive"),
          args: [
            { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
            { name: __gh_s("app"), ty: { v: __gh_contract_spec.ContractTypeKind.Named, named: { name: { crate_name: __gh_s("flyby-engine"), major: __gh_s("0.1"), module_path: __gh_s("flyby_engine"), declared: __gh_s("StellarAddress") }, args: [] } } },
            { name: __gh_s("key"), ty: { v: __gh_contract_spec.ContractTypeKind.Vector, vector: { element: { v: __gh_contract_spec.ContractTypeKind.U8 }, max_len: 128n } } },
            { name: __gh_s("state"), ty: { v: __gh_contract_spec.ContractTypeKind.Vector, vector: { element: { v: __gh_contract_spec.ContractTypeKind.U8 }, max_len: 4096n } } },
            { name: __gh_s("data"), ty: { v: __gh_contract_spec.ContractTypeKind.Vector, vector: { element: { v: __gh_contract_spec.ContractTypeKind.U8 }, max_len: 768n } } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Void },
          effect: __gh_client_contract.ContractMethodEffect.EffectStateChanging,
        },
        {
          name: __gh_s("flyby_release"),
          args: [
            { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Void },
          effect: __gh_client_contract.ContractMethodEffect.EffectStateChanging,
        },
      ],
    },
    {
      name: __gh_s("Tug"),
      vers: __gh_s("0.1.0"),
      throws: [
        { selector: 0x169ebbf943c7c369n, ty: { v: __gh_contract_spec.ContractTypeKind.Named, named: { name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("TugError") }, args: [] } } },
      ],
      methods: [
        {
          name: __gh_s("claim_round"),
          args: [
            { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Void },
          effect: null,
        },
        {
          name: __gh_s("commit"),
          args: [
            { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Void },
          effect: null,
        },
        {
          name: __gh_s("initialize"),
          args: [
            { name: __gh_s("config"), ty: { v: __gh_contract_spec.ContractTypeKind.Named, named: { name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("Config") }, args: [] } } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Void },
          effect: null,
        },
        {
          name: __gh_s("pull"),
          args: [
            { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
            { name: __gh_s("side"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Void },
          effect: null,
        },
        {
          name: __gh_s("rope"),
          args: [
            { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          ],
          return_type: { v: __gh_contract_spec.ContractTypeKind.Option, option_inner: { v: __gh_contract_spec.ContractTypeKind.Named, named: { name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug::record"), declared: __gh_s("Rope") }, args: [] } } },
          effect: null,
        },
      ],
    },
  ],
  type_defs: [
    {
      v: __gh_contract_spec.ContractTypeDefKind.TypeDefUnion,
      union_def: {
        name: { crate_name: __gh_s("flyby-engine"), major: __gh_s("0.1"), module_path: __gh_s("flyby_engine"), declared: __gh_s("StellarAddress") },
        type_params: [],
        cases: [
          {
            name: __gh_s("Account"),
            discriminant: 0n,
            case_type: { v: __gh_contract_spec.ContractUnionCaseKind.UnionCaseTuple, tuple: [{ v: __gh_contract_spec.ContractTypeKind.Array, array: { element: { v: __gh_contract_spec.ContractTypeKind.U8 }, len: 32n } }] },
          },
          {
            name: __gh_s("Contract"),
            discriminant: 1n,
            case_type: { v: __gh_contract_spec.ContractUnionCaseKind.UnionCaseTuple, tuple: [{ v: __gh_contract_spec.ContractTypeKind.Array, array: { element: { v: __gh_contract_spec.ContractTypeKind.U8 }, len: 32n } }] },
          },
        ],
      },
    },
    {
      v: __gh_contract_spec.ContractTypeDefKind.TypeDefStruct,
      struct_def: {
        name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("Config") },
        type_params: [],
        fields: [
          { name: __gh_s("port"), ty: { v: __gh_contract_spec.ContractTypeKind.Address } },
          { name: __gh_s("home"), ty: { v: __gh_contract_spec.ContractTypeKind.Named, named: { name: { crate_name: __gh_s("flyby-engine"), major: __gh_s("0.1"), module_path: __gh_s("flyby_engine"), declared: __gh_s("StellarAddress") }, args: [] } } },
        ],
      },
    },
    {
      v: __gh_contract_spec.ContractTypeDefKind.TypeDefEnum,
      enum_def: {
        name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("TugError") },
        variants: [
          { name: __gh_s("AlreadyInitialized"), value: 1n },
          { name: __gh_s("Stranger"), value: 2n },
          { name: __gh_s("NotAllowed"), value: 3n },
          { name: __gh_s("NotHere"), value: 4n },
          { name: __gh_s("BadState"), value: 5n },
          { name: __gh_s("BadSide"), value: 6n },
          { name: __gh_s("RoundNotWon"), value: 7n },
        ],
      },
    },
    {
      v: __gh_contract_spec.ContractTypeDefKind.TypeDefStruct,
      struct_def: {
        name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug::record"), declared: __gh_s("Rope") },
        type_params: [],
        fields: [
          { name: __gh_s("round"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
          { name: __gh_s("left_pulls"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          { name: __gh_s("right_pulls"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          { name: __gh_s("left_wins"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
          { name: __gh_s("right_wins"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
          { name: __gh_s("round_base_left"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
          { name: __gh_s("round_base_right"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
        ],
      },
    },
  ],
  events: [
    {
      name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("Committed") },
      signature: __gh_protocol.topic(__gh_protocol_utils.fromHex("b853102f8a0e5828f4a93e4094deefb353098fd5ba70fdc3862a63721c772c51")),
      topics: [
        { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
      ],
      fields: [
        { name: __gh_s("round"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
        { name: __gh_s("left_pulls"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
        { name: __gh_s("right_pulls"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
      ],
    },
    {
      name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("Pulled") },
      signature: __gh_protocol.topic(__gh_protocol_utils.fromHex("af5d6b496ae2f3027d24fec9f404e12e99712b0f3cc5ac83041583f32794e5a9")),
      topics: [
        { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
      ],
      fields: [
        { name: __gh_s("side"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
        { name: __gh_s("player"), ty: { v: __gh_contract_spec.ContractTypeKind.Address } },
      ],
    },
    {
      name: { crate_name: __gh_s("tug"), major: __gh_s("0.1"), module_path: __gh_s("tug"), declared: __gh_s("RoundWon") },
      signature: __gh_protocol.topic(__gh_protocol_utils.fromHex("79244250d8c2f63bb37364c97596aed776ffc0c83b5163f1e12e4bdcf0700668")),
      topics: [
        { name: __gh_s("delegation"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
      ],
      fields: [
        { name: __gh_s("round"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
        { name: __gh_s("winner"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
        { name: __gh_s("left_wins"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
        { name: __gh_s("right_wins"), ty: { v: __gh_contract_spec.ContractTypeKind.U32 } },
        { name: __gh_s("left_pulls"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
        { name: __gh_s("right_pulls"), ty: { v: __gh_contract_spec.ContractTypeKind.U64 } },
      ],
    },
  ],
};

const __gh_codecs = __gh_client_contract.createContractCodecContext(spec.type_defs);

export const FlybyApp = {
  v0_1: {
    /** Declared effect: stateChanging. Author declaration; not compiler/runtime enforced. */
    flybyReceive: __gh_client_contract.defineContractMethod<
      FlybyApp.v0_1.FlybyReceiveArgs,
      FlybyApp.v0_1.FlybyReceiveResult,
      FlybyApp.v0_1.DeclaredException
    >({
      interfaceName: "FlybyApp",
      interfaceVersion: "0.1.0",
      abiName: "flyby_receive",
      publicName: "flybyReceive",
      entrypoint: __gh_entrypoints.FlybyApp.v0_1.flybyReceive,
      effect: spec.interfaces[0]!.methods[0]!.effect,
      args: [
        {
          abiName: "delegation",
          publicName: "delegation",
          type: spec.interfaces[0]!.methods[0]!.args[0]!.ty,
        },
        {
          abiName: "app",
          publicName: "app",
          type: spec.interfaces[0]!.methods[0]!.args[1]!.ty,
        },
        {
          abiName: "key",
          publicName: "key",
          type: spec.interfaces[0]!.methods[0]!.args[2]!.ty,
        },
        {
          abiName: "state",
          publicName: "state",
          type: spec.interfaces[0]!.methods[0]!.args[3]!.ty,
        },
        {
          abiName: "data",
          publicName: "data",
          type: spec.interfaces[0]!.methods[0]!.args[4]!.ty,
        },
      ],
      returnType: spec.interfaces[0]!.methods[0]!.return_type,
      throws: [
      ],
      codecs: __gh_codecs,
    }),
    /** Declared effect: stateChanging. Author declaration; not compiler/runtime enforced. */
    flybyRelease: __gh_client_contract.defineContractMethod<
      FlybyApp.v0_1.FlybyReleaseArgs,
      FlybyApp.v0_1.FlybyReleaseResult,
      FlybyApp.v0_1.DeclaredException
    >({
      interfaceName: "FlybyApp",
      interfaceVersion: "0.1.0",
      abiName: "flyby_release",
      publicName: "flybyRelease",
      entrypoint: __gh_entrypoints.FlybyApp.v0_1.flybyRelease,
      effect: spec.interfaces[0]!.methods[1]!.effect,
      args: [
        {
          abiName: "delegation",
          publicName: "delegation",
          type: spec.interfaces[0]!.methods[1]!.args[0]!.ty,
        },
      ],
      returnType: spec.interfaces[0]!.methods[1]!.return_type,
      throws: [
      ],
      codecs: __gh_codecs,
    }),
  },
} as const;

export const Tug = {
  v0_1: {
    claimRound: __gh_client_contract.defineContractMethod<
      Tug.v0_1.ClaimRoundArgs,
      Tug.v0_1.ClaimRoundResult,
      Tug.v0_1.DeclaredException
    >({
      interfaceName: "Tug",
      interfaceVersion: "0.1.0",
      abiName: "claim_round",
      publicName: "claimRound",
      entrypoint: __gh_entrypoints.Tug.v0_1.claimRound,
      effect: spec.interfaces[1]!.methods[0]!.effect,
      args: [
        {
          abiName: "delegation",
          publicName: "delegation",
          type: spec.interfaces[1]!.methods[0]!.args[0]!.ty,
        },
      ],
      returnType: spec.interfaces[1]!.methods[0]!.return_type,
      throws: [
        {
          selector: 0x169ebbf943c7c369n,
          name: "TugError",
          type: spec.interfaces[1]!.throws[0]!.ty,
        },
      ],
      codecs: __gh_codecs,
    }),
    commit: __gh_client_contract.defineContractMethod<
      Tug.v0_1.CommitArgs,
      Tug.v0_1.CommitResult,
      Tug.v0_1.DeclaredException
    >({
      interfaceName: "Tug",
      interfaceVersion: "0.1.0",
      abiName: "commit",
      publicName: "commit",
      entrypoint: __gh_entrypoints.Tug.v0_1.commit,
      effect: spec.interfaces[1]!.methods[1]!.effect,
      args: [
        {
          abiName: "delegation",
          publicName: "delegation",
          type: spec.interfaces[1]!.methods[1]!.args[0]!.ty,
        },
      ],
      returnType: spec.interfaces[1]!.methods[1]!.return_type,
      throws: [
        {
          selector: 0x169ebbf943c7c369n,
          name: "TugError",
          type: spec.interfaces[1]!.throws[0]!.ty,
        },
      ],
      codecs: __gh_codecs,
    }),
    initialize: __gh_client_contract.defineContractMethod<
      Tug.v0_1.InitializeArgs,
      Tug.v0_1.InitializeResult,
      Tug.v0_1.DeclaredException
    >({
      interfaceName: "Tug",
      interfaceVersion: "0.1.0",
      abiName: "initialize",
      publicName: "initialize",
      entrypoint: __gh_entrypoints.Tug.v0_1.initialize,
      effect: spec.interfaces[1]!.methods[2]!.effect,
      args: [
        {
          abiName: "config",
          publicName: "config",
          type: spec.interfaces[1]!.methods[2]!.args[0]!.ty,
        },
      ],
      returnType: spec.interfaces[1]!.methods[2]!.return_type,
      throws: [
        {
          selector: 0x169ebbf943c7c369n,
          name: "TugError",
          type: spec.interfaces[1]!.throws[0]!.ty,
        },
      ],
      codecs: __gh_codecs,
    }),
    pull: __gh_client_contract.defineContractMethod<
      Tug.v0_1.PullArgs,
      Tug.v0_1.PullResult,
      Tug.v0_1.DeclaredException
    >({
      interfaceName: "Tug",
      interfaceVersion: "0.1.0",
      abiName: "pull",
      publicName: "pull",
      entrypoint: __gh_entrypoints.Tug.v0_1.pull,
      effect: spec.interfaces[1]!.methods[3]!.effect,
      args: [
        {
          abiName: "delegation",
          publicName: "delegation",
          type: spec.interfaces[1]!.methods[3]!.args[0]!.ty,
        },
        {
          abiName: "side",
          publicName: "side",
          type: spec.interfaces[1]!.methods[3]!.args[1]!.ty,
        },
      ],
      returnType: spec.interfaces[1]!.methods[3]!.return_type,
      throws: [
        {
          selector: 0x169ebbf943c7c369n,
          name: "TugError",
          type: spec.interfaces[1]!.throws[0]!.ty,
        },
      ],
      codecs: __gh_codecs,
    }),
    rope: __gh_client_contract.defineContractMethod<
      Tug.v0_1.RopeArgs,
      Tug.v0_1.RopeResult,
      Tug.v0_1.DeclaredException
    >({
      interfaceName: "Tug",
      interfaceVersion: "0.1.0",
      abiName: "rope",
      publicName: "rope",
      entrypoint: __gh_entrypoints.Tug.v0_1.rope,
      effect: spec.interfaces[1]!.methods[4]!.effect,
      args: [
        {
          abiName: "delegation",
          publicName: "delegation",
          type: spec.interfaces[1]!.methods[4]!.args[0]!.ty,
        },
      ],
      returnType: spec.interfaces[1]!.methods[4]!.return_type,
      throws: [
        {
          selector: 0x169ebbf943c7c369n,
          name: "TugError",
          type: spec.interfaces[1]!.throws[0]!.ty,
        },
      ],
      codecs: __gh_codecs,
    }),
  },
} as const;

export const tug = {
  v0_1: {
    Committed: __gh_client_contract.defineContractEvent<
      "Committed",
      tug.v0_1.Committed["topics"],
      tug.v0_1.Committed["fields"],
      tug.v0_1.CommittedFilter
    >({
      name: "Committed",
      signature: spec.events[0]!.signature,
      topics: [
        {
          name: "delegation",
          type: spec.events[0]!.topics[0]!.ty,
          representation: "u64",
        },
      ],
      fields: [
        { name: "round", type: spec.events[0]!.fields[0]!.ty },
        { name: "left_pulls", type: spec.events[0]!.fields[1]!.ty },
        { name: "right_pulls", type: spec.events[0]!.fields[2]!.ty },
      ],
      codecs: __gh_codecs,
    }),
    Pulled: __gh_client_contract.defineContractEvent<
      "Pulled",
      tug.v0_1.Pulled["topics"],
      tug.v0_1.Pulled["fields"],
      tug.v0_1.PulledFilter
    >({
      name: "Pulled",
      signature: spec.events[1]!.signature,
      topics: [
        {
          name: "delegation",
          type: spec.events[1]!.topics[0]!.ty,
          representation: "u64",
        },
      ],
      fields: [
        { name: "side", type: spec.events[1]!.fields[0]!.ty },
        { name: "player", type: spec.events[1]!.fields[1]!.ty },
      ],
      codecs: __gh_codecs,
    }),
    RoundWon: __gh_client_contract.defineContractEvent<
      "RoundWon",
      tug.v0_1.RoundWon["topics"],
      tug.v0_1.RoundWon["fields"],
      tug.v0_1.RoundWonFilter
    >({
      name: "RoundWon",
      signature: spec.events[2]!.signature,
      topics: [
        {
          name: "delegation",
          type: spec.events[2]!.topics[0]!.ty,
          representation: "u64",
        },
      ],
      fields: [
        { name: "round", type: spec.events[2]!.fields[0]!.ty },
        { name: "winner", type: spec.events[2]!.fields[1]!.ty },
        { name: "left_wins", type: spec.events[2]!.fields[2]!.ty },
        { name: "right_wins", type: spec.events[2]!.fields[3]!.ty },
        { name: "left_pulls", type: spec.events[2]!.fields[4]!.ty },
        { name: "right_pulls", type: spec.events[2]!.fields[5]!.ty },
      ],
      codecs: __gh_codecs,
    }),
    TugError: {
      "AlreadyInitialized": 1n,
      "Stranger": 2n,
      "NotAllowed": 3n,
      "NotHere": 4n,
      "BadState": 5n,
      "BadSide": 6n,
      "RoundNotWon": 7n,
    },
  },
} as const;

export type FlybyAppEvent = tug.v0_1.Committed | tug.v0_1.Pulled | tug.v0_1.RoundWon;

export function decodeEvent(__gh_event: { topics: globalThis.Uint8Array[]; data: globalThis.Uint8Array }): FlybyAppEvent | null {
  return tug.v0_1.Committed.decode(__gh_event) ?? tug.v0_1.Pulled.decode(__gh_event) ?? tug.v0_1.RoundWon.decode(__gh_event);
}

// The types the namespaces above refer to, under names no declaration can capture.
export namespace __gh_codegen {
  export type flyby_engine$v0_1$StellarAddress = flyby_engine.v0_1.StellarAddress;
  export type tug$v0_1$Config = tug.v0_1.Config;
  export type tug$v0_1$TugError = tug.v0_1.TugError;
  export type tug$v0_1$record$Rope = tug.v0_1.record.Rope;
}
