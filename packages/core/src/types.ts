// Helper type to generate all possible nested paths from a type
// e.g., for { child: { name: string } }, generates "child" | "child.name"
export type NestedKeyOf<T> =
	NonNullable<T> extends infer Obj
		? {
				[K in keyof Obj & string]: NonNullable<Obj[K]> extends Array<any>
					? K // Don't traverse into arrays
					: NonNullable<Obj[K]> extends object
						? NonNullable<Obj[K]> extends Date
							? K // Don't traverse into Date objects
							: K | `${K}.${NestedKeyOf<NonNullable<Obj[K]>>}`
						: K;
			}[keyof Obj & string]
		: never;

// Helper type to extract the type from a nested path
// e.g., GetNestedType<User, 'child.age'> returns number
export type GetNestedType<T, Path extends string> =
	NonNullable<T> extends infer Obj
		? Path extends keyof Obj
			? undefined extends T
				? Obj[Path] | undefined
				: Obj[Path]
			: Path extends `${infer K}.${infer Rest}`
				? K extends keyof Obj
					? GetNestedType<undefined extends T ? Obj[K] | undefined : Obj[K], Rest>
					: never
				: never
		: never;

declare const schemaBrand: unique symbol;

export type Schema<T, PK extends keyof T = keyof T> = {
	primaryKey: PK;
	indexes?: Array<NestedKeyOf<T>>;
	multiEntry?: Array<NestedKeyOf<T>>;
	readonly [schemaBrand]?: T;
};

// Query-related types
// Support both direct keys and nested paths in criteria
export type Criteria<T> = {
	[K in keyof T]?: T[K];
} & {
	[K in NestedKeyOf<T>]?: K extends keyof T ? T[K] : GetNestedType<T, K>;
};

type IsAny<T> = 0 extends 1 & T ? true : false;

type ArrayElement<V> =
	IsAny<V> extends true ? any : NonNullable<V> extends ReadonlyArray<infer E> ? E : never;

type ScalarValue<V> =
	IsAny<V> extends true
		? any
		: NonNullable<V> extends ReadonlyArray<infer E>
			? NonNullable<E>
			: NonNullable<V>;

type OrderedValue<V> =
	IsAny<V> extends true ? any : Extract<ScalarValue<V>, number | string | Date>;

type StringValue<V> = IsAny<V> extends true ? any : Extract<ScalarValue<V>, string>;

type WhereStageForValue<T, V> = {
	anyOf(values: [ArrayElement<V>] extends [never] ? V[] : ArrayElement<V>[]): ExecutableStage<T>;
	equals(value: V): ExecutableStage<T>;
} & ([ArrayElement<V>] extends [never]
	? unknown
	: {
			allOf(values: ArrayElement<V>[]): ExecutableStage<T>;
		}) &
	([OrderedValue<V>] extends [never]
		? unknown
		: {
				gt(value: OrderedValue<V>): ExecutableStage<T>;
				gte(value: OrderedValue<V>): ExecutableStage<T>;
				lt(value: OrderedValue<V>): ExecutableStage<T>;
				lte(value: OrderedValue<V>): ExecutableStage<T>;
				between(lower: OrderedValue<V>, upper: OrderedValue<V>): ExecutableStage<T>;
			}) &
	([StringValue<V>] extends [never]
		? unknown
		: {
				startsWith(prefix: StringValue<V>): ExecutableStage<T>;
			});

export type WhereStage<T, K extends keyof T = keyof T> = WhereStageForValue<T, T[K]>;

// Overload for nested paths using string
export type WhereStageNested<T, Path extends string> = WhereStageForValue<
	T,
	GetNestedType<T, Path>
>;

export type PaginatedStage<T> = Omit<ExecutableStage<T>, 'limit' | 'offset' | 'sortBy' | 'filter'>;

export type LimitedStage<T> = PaginatedStage<T> & {
	offset(count: number): PaginatedStage<T>;
};

export type OffsetStage<T> = PaginatedStage<T> & {
	limit(count: number): PaginatedStage<T>;
};

export type SortedStage<T> = Omit<ExecutableStage<T>, 'sortBy' | 'filter'>;

export type OrderableStage<T> = SortedStage<T> & {
	reverse(): SortedStage<T>;
};

export type ExecutableStage<T> = {
	sortBy(field: keyof T | NestedKeyOf<T>): OrderableStage<T>;
	limit(count: number): LimitedStage<T>;
	offset(count: number): OffsetStage<T>;
	filter(callback: (document: T) => boolean): ExecutableStage<T>;
	toArray(): T[];
	first(): T | undefined;
	last(): T | undefined;
	modify(changes: Partial<T>): (T[keyof T] | undefined)[];
	delete(): Array<T[keyof T] | undefined>;
	count(): number;
};
