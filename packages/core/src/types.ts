// Helper type to generate all possible nested paths from a type
// e.g., for { child: { name: string } }, generates "child" | "child.name"
export type NestedKeyOf<T> = {
	[K in keyof T & string]: T[K] extends Array<any>
		? K // Don't traverse into arrays
		: T[K] extends object
			? T[K] extends Date
				? K // Don't traverse into Date objects
				: K | `${K}.${NestedKeyOf<T[K]>}`
			: K;
}[keyof T & string];

// Helper type to extract the type from a nested path
// e.g., GetNestedType<User, 'child.age'> returns number
export type GetNestedType<T, Path extends string> = Path extends keyof T
	? T[Path]
	: Path extends `${infer K}.${infer Rest}`
		? K extends keyof T
			? GetNestedType<T[K], Rest>
			: never
		: never;

export type Schema<T, PK extends keyof T = keyof T> = {
	primaryKey: PK;
	indexes?: Array<NestedKeyOf<T>>;
	multiEntry?: Array<NestedKeyOf<T>>;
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

type WhereStageForValue<T, V> = {
	anyOf(values: [ArrayElement<V>] extends [never] ? V[] : ArrayElement<V>[]): ExecutableStage<T>;
	equals(value: V): ExecutableStage<T>;
} & ([ArrayElement<V>] extends [never]
	? unknown
	: {
			allOf(values: ArrayElement<V>[]): ExecutableStage<T>;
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
