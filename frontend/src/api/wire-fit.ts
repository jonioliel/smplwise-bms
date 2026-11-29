/**
 * WIRE-ACCESS-2580 (review FE2-14): a compile-time comparison of what a screen reads with what the server sends.
 *
 * The access-control, intercom and WisKey clients keep their hand-written types where they narrow on purpose (a state's values, a
 * field an older server may leave out), and declare `export type WireContract = WireFits<[WireFit<Server, Client>, ...]>` with one
 * entry per route they call: `Server` is the generated answer (./generated/wire-*.ts, written by scripts/gen_wire_types.py from the
 * backend's response models), `Client` the type the screens read. `tsc` then fails when the server renames, drops or retypes a field
 * a screen reads, and the error names the path:
 *
 *     Type '[true, { wire_drift: Spelled<"$.station.online: may be absent">; }]' does not satisfy the constraint 'true[]'.
 *
 * (A drift deep inside a large answer may be printed as the unexpanded `ObjectDrift<Server, Client, "$">`; compare that entry's
 * fields one by one to find it.)
 *
 * What counts as drift (each is a field the screen reads that the server does not give as typed):
 *   - `not sent`: the client type has a required key the server's model does not have (an optional one is left alone: the screen
 *     already copes with its absence, and one client type often serves several answers - three WisKey capabilities, say);
 *   - `may be absent`: the server leaves the key out at times, the client type says it is always there;
 *   - `may be null`: the server can send null, the client type does not allow it;
 *   - `the server sends <kind>`: a string where the client reads a number, an object where it reads a list, and so on.
 * Not drift: a server value typed `unknown` (passed through as stored - the client narrows it), a client string / number literal
 * union where the server says `string` / `number` (the values the service fixes), keys the client does not read, index signatures.
 */

type IsAny<T> = 0 extends 1 & T ? true : false;
type IsUnknown<T> = IsAny<T> extends true ? false : unknown extends T ? true : false;
type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;
type Prim = string | number | boolean | bigint | symbol;
type Widen<T> = T extends string ? string : T extends number ? number : T extends boolean ? boolean : T;
type KindOf<T> = T extends string ? 'a string' : T extends number ? 'a number' : T extends boolean ? 'a boolean' : T extends readonly unknown[] ? 'a list' : T extends object ? 'an object' : 'a value';
/** `unknown` and `any` inside a server type turned into `any`, for the plain assignability fallback. */
type Loose<T> = IsAny<T> extends true ? any : IsUnknown<T> extends true ? any : T extends Prim | null | undefined ? T : T extends readonly (infer E)[] ? Loose<E>[] : { [K in keyof T]: Loose<T[K]> };
type LiteralKeys<T> = { [K in keyof T]-?: string extends K ? never : number extends K ? never : K extends string ? K : never }[keyof T];
type IsOptional<T, K extends keyof T> = {} extends Pick<T, K> ? true : false;

/** The paths where the client type `C` reads something the server type `S` does not give (never = it fits). */
type WireDrift<S, C, P extends string = '$'> = IsAny<S> extends true
  ? never
  : IsUnknown<S> extends true
    ? never
    : IsAny<C> extends true
      ? never
      : IsUnknown<C> extends true
        ? never
        : (null extends S ? (null extends C ? never : `${P}: may be null`) : never) | ValueDrift<Exclude<S, null | undefined>, Exclude<C, null | undefined>, P>;

type ValueDrift<S, C, P extends string> = [S] extends [never]
  ? never
  : [C] extends [never]
    ? `${P}: the server sends ${KindOf<S>}`
    : [S] extends [readonly (infer SE)[]]
      ? [C] extends [readonly (infer CE)[]]
        ? WireDrift<SE, CE, `${P}[]`>
        : `${P}: the server sends a list`
      : [S] extends [Prim]
        ? [S] extends [Widen<C>]
          ? never
          : `${P}: the server sends ${KindOf<S>}`
        : [S] extends [object]
          ? [C] extends [readonly unknown[]]
            ? `${P}: the server sends an object`
            : [C] extends [Prim]
              ? `${P}: the server sends an object`
              : IsUnion<C> extends true
                ? UnionDrift<S, C, P>
                : ObjectsDrift<S, C, P>
          : [Loose<S>] extends [C]
            ? never
            : `${P}: does not fit`;

/** A client union of objects (a tagged answer the screen tells apart: `{ kind: 'iana' } | { kind: 'device'; ... }`) against the server's
 * one flattened model: only the keys every member requires must be sent (the values per member cannot be compared with a flattened
 * model - its optional / nullable fields are the other members' shape). */
type UnionDrift<S, C, P extends string> = [Loose<S>] extends [C]
  ? never
  : { [K in RequiredInAll<C>]: K extends keyof S ? never : `${P}.${K}: not sent` }[RequiredInAll<C>];
/** The keys every member of the union has and requires (`keyof` of a union is the common keys; an optional one reads `undefined`). */
type RequiredInAll<C> = { [K in Extract<keyof C, string>]-?: undefined extends C[K] ? never : K }[Extract<keyof C, string>];

/** Every member of a server union of objects (a tagged answer) must fit the client's object. */
type ObjectsDrift<S, C, P extends string> = S extends object ? ObjectDrift<S, C, P> : never;

type ObjectDrift<S, C, P extends string> = {
  [K in LiteralKeys<C>]-?: K extends keyof S
    ?
        | (IsOptional<S, K> extends true ? (undefined extends C[K] ? never : `${P}.${K}: may be absent`) : never)
        | WireDrift<Exclude<S[K], undefined>, Exclude<C[K], undefined>, `${P}.${K}`>
    : string extends keyof S
      ? WireDrift<S[keyof S & string], Exclude<C[K], undefined>, `${P}.${K}`>
      : undefined extends C[K]
        ? never
        : `${P}.${K}: not sent`;
}[LiteralKeys<C>];

/** `true` when the client type `C` fits the server answer `S`; otherwise an object naming the drift (a compile error in WireFits). */
export type WireFit<S, C> = [WireDrift<S, C>] extends [never] ? true : { wire_drift: Spelled<WireDrift<S, C>> };

/** The drift paths as the keys of an object (an error message then lists every path instead of the unexpanded alias). */
type Spelled<D> = { [P in D & string]: 0 };

/** A client module's list of checks: compiles only when every entry is `true`. */
export type WireFits<T extends true[]> = T;
