import { Collection, type CollectionOperation } from '@/collection.js';
import type {
	Criteria,
	ExecutableStage,
	LimitedStage,
	NestedKeyOf,
	OffsetStage,
	OrderableStage,
	SortedStage,
} from '@/types';
import { BTree, compareKeys } from '@/utils/bTree.js';
import { getNestedValue } from '@/utils/getNestedValue';
import { createLazyCloneProxy } from '@/utils/lazyCloneProxy.js';
import { normalizeKey } from '@/utils/normalizeKey.js';

/**
 * whereCriteria (Object): always perform exact query
 * whereStage (String)
 * - $equals (Any): perform exact query
 * - $anyOf (Array): perform inexact query
 * - $allOf (Array): perform inexact query
 * - $range (RangeOperator): range / prefix query over sorted B+Tree
 **/

type RangeFilter = {
	lower?: unknown;
	hasLower?: boolean;
	includeLower?: boolean;
	upper?: unknown;
	hasUpper?: boolean;
	includeUpper?: boolean;
	expectedType: 'string' | 'number';
	startsWith?: string;
	invalid?: boolean;
};

type WhereStageOperator = {
	$anyOf?: any[];
	$equals?: any;
	$allOf?: any[];
	$range?: RangeFilter;
};

function getPrefixUpperBound(prefix: string): string | undefined {
	for (let i = prefix.length - 1; i >= 0; i--) {
		const code = prefix.charCodeAt(i);
		if (code < 0xffff) {
			return prefix.slice(0, i) + String.fromCharCode(code + 1);
		}
	}
	return undefined;
}

interface CollectionInternal<T, PK extends keyof T> {
	getSortedKeyTree(field: string): BTree<unknown> | null;
	getPrimaryDocument(normalizedKey: unknown): T | undefined;
	getIndexBucket(field: string, normalizedKey: unknown): Map<unknown, T> | undefined;
	getAllDocuments(): IterableIterator<T>;
	runBatch<R>(fn: () => R): R;
	notifyObservers(type: CollectionOperation, keys: Array<T[PK] | undefined>): void;
}

export class Query<T = any, PK extends keyof T = keyof T> implements ExecutableStage<T> {
	private results: T[] | null = null;
	private orderField: keyof T | NestedKeyOf<T> | null = null;
	private orderDirection: 'asc' | 'desc' = 'asc';
	private limitCount: number | null = null;
	private offsetCount: number = 0;
	private whereStage: [Extract<keyof T, string>, WhereStageOperator] | null = null;
	private filterCallbacks: Array<(document: T) => boolean> = [];
	private isExact: boolean = true;

	readonly collection: Collection<T, PK>;
	readonly criteria: Criteria<T>;
	private readonly internal: CollectionInternal<T, PK>;

	constructor(collection: Collection<T, PK>, criteria: Criteria<T> | keyof T | NestedKeyOf<T>) {
		this.collection = collection;
		this.internal = collection as unknown as CollectionInternal<T, PK>;
		this.criteria = typeof criteria === 'object' ? criteria : ({} as Criteria<T>);

		if (typeof criteria === 'string') {
			if (!this.isIndexedField(criteria)) {
				throw new Error('Ramify: The field is not a primary key or an index');
			}
			this.whereStage = [criteria as Extract<keyof T, string>, {}];
			this.criteria = {} as Criteria<T>;
		}
	}

	anyOf(values: any[]): ExecutableStage<T> {
		if (this.whereStage) {
			const [, operator] = this.whereStage;
			operator.$anyOf = values;
		}
		return this as ExecutableStage<T>;
	}

	allOf(values: any[]): ExecutableStage<T> {
		if (this.whereStage) {
			const [, operator] = this.whereStage;
			operator.$allOf = values;
		}
		return this as ExecutableStage<T>;
	}

	equals(value: any): ExecutableStage<T> {
		if (this.whereStage) {
			const [, operator] = this.whereStage;
			operator.$equals = value;
		}
		return this as ExecutableStage<T>;
	}

	private setRange(range: Omit<RangeFilter, 'expectedType' | 'invalid'>): ExecutableStage<T> {
		if (!this.whereStage) return this as ExecutableStage<T>;

		const lower = range.hasLower ? normalizeKey(range.lower) : undefined;
		const upper = range.hasUpper ? normalizeKey(range.upper) : undefined;
		const hasNaN =
			(typeof lower === 'number' && Number.isNaN(lower)) ||
			(typeof upper === 'number' && Number.isNaN(upper));
		const cmp = lower !== undefined && upper !== undefined ? compareKeys(lower, upper) : 0;

		this.whereStage[1].$range = {
			...range,
			lower,
			upper,
			expectedType:
				range.startsWith !== undefined || typeof (lower ?? upper) === 'string'
					? 'string'
					: 'number',
			invalid: hasNaN || cmp > 0,
		};
		return this as ExecutableStage<T>;
	}

	gt(value: number | string | Date): ExecutableStage<T> {
		return this.setRange({ lower: value, hasLower: true, includeLower: false });
	}

	gte(value: number | string | Date): ExecutableStage<T> {
		return this.setRange({ lower: value, hasLower: true, includeLower: true });
	}

	lt(value: number | string | Date): ExecutableStage<T> {
		return this.setRange({ upper: value, hasUpper: true, includeUpper: false });
	}

	lte(value: number | string | Date): ExecutableStage<T> {
		return this.setRange({ upper: value, hasUpper: true, includeUpper: true });
	}

	between(lower: number | string | Date, upper: number | string | Date): ExecutableStage<T> {
		return this.setRange({
			lower,
			hasLower: true,
			includeLower: true,
			upper,
			hasUpper: true,
			includeUpper: true,
		});
	}

	startsWith(prefix: string): ExecutableStage<T> {
		const upper = getPrefixUpperBound(prefix);
		return this.setRange({
			lower: prefix,
			hasLower: true,
			includeLower: true,
			upper,
			hasUpper: upper !== undefined,
			includeUpper: false,
			startsWith: prefix,
		});
	}

	first(): T | undefined {
		const docs = this.results ?? this.runQuery(this.limitCount === 0 ? 0 : 1, this.orderDirection);
		return docs.length ? createLazyCloneProxy<T>(docs[0]) : undefined;
	}

	last(): T | undefined {
		if (this.results) {
			return this.results.length ? createLazyCloneProxy<T>(this.results.at(-1) as T) : undefined;
		}
		if (this.limitCount === 0) return undefined;

		const orderFieldStr = this.orderField ? String(this.orderField) : null;
		const rangeField = this.whereStage?.[1].$range ? this.whereStage[0] : null;
		const targetField = rangeField ?? orderFieldStr;
		const canReverseForLast =
			this.limitCount === null &&
			this.offsetCount === 0 &&
			targetField !== null &&
			!this.collection.multiEntryIndexes.includes(targetField) &&
			(rangeField
				? orderFieldStr === null || orderFieldStr === rangeField
				: this.whereStage === null && Object.keys(this.criteria as object).length === 0);

		if (canReverseForLast) {
			const reversed = this.orderDirection === 'asc' ? 'desc' : 'asc';
			const docs = this.runQuery(1, reversed);
			return docs.length ? createLazyCloneProxy<T>(docs[0]) : undefined;
		}

		const docs = this.runQuery(this.limitCount, this.orderDirection);
		this.results = docs;
		return docs.length ? createLazyCloneProxy<T>(docs.at(-1) as T) : undefined;
	}

	toArray(): T[] {
		return this.getResults().map((document) => createLazyCloneProxy<T>(document));
	}

	modify(changes: Partial<T>): (T[PK] | undefined)[] {
		return this.applyToMatchedDocs('update', (key) => this.collection.update(key, changes));
	}

	delete(): Array<T[PK] | undefined> {
		return this.applyToMatchedDocs('delete', (key) => this.collection.delete(key));
	}

	private applyToMatchedDocs(
		operation: 'update' | 'delete',
		action: (key: T[PK]) => T[PK] | undefined
	): Array<T[PK] | undefined> {
		const docs = this.getResults();
		const keys: T[PK][] = [];
		const results = this.internal.runBatch(() =>
			docs.map((document) => {
				const key = document[this.collection.primaryKey as PK];
				keys.push(key);
				return action(key);
			})
		);

		this.internal.notifyObservers(operation, keys);
		return results;
	}

	sortBy(field: keyof T | NestedKeyOf<T>): OrderableStage<T> {
		const fieldStr = String(field);
		if (!this.isIndexedField(fieldStr)) {
			throw new Error(
				`Ramify: Cannot sort by "${fieldStr}". Field is not a primary key or an index.`
			);
		}
		this.orderField = field;
		return this;
	}

	reverse(): SortedStage<T> {
		this.orderDirection = 'desc';
		return this;
	}

	limit(count: number): LimitedStage<T> {
		this.limitCount = count;
		return this;
	}

	offset(count: number): OffsetStage<T> {
		this.offsetCount = count;
		return this;
	}

	filter(callback: (document: T) => boolean): ExecutableStage<T> {
		this.filterCallbacks.push(callback);
		return this;
	}

	each(callback: (document: T) => void): void {
		this.getResults().forEach((element) => callback(createLazyCloneProxy<T>(element) as T));
	}

	count(): number {
		return this.getResults().length;
	}

	private isIndexedField(field: string): boolean {
		return (
			field === String(this.collection.primaryKey) ||
			this.collection.indexes.includes(field) ||
			this.collection.multiEntryIndexes.includes(field)
		);
	}

	private matchesFilters(document: T): boolean {
		for (const callback of this.filterCallbacks) {
			if (!callback(createLazyCloneProxy<T>(document) as T)) return false;
		}
		return true;
	}

	private getResults(): T[] {
		if (!this.results) {
			this.results = this.runQuery(this.limitCount, this.orderDirection);
		}
		return this.results;
	}

	private runQuery(limitCount: number | null, orderDirection: 'asc' | 'desc'): T[] {
		const { criteria, collection, orderField, offsetCount, whereStage } = this;

		const hasWhereStage = whereStage !== null;
		const hasCriteria = Object.keys(criteria as object).length > 0;
		const orderFieldStr = orderField ? String(orderField) : null;

		let candidates: Iterable<T>;
		let needsMatchCheck = true;
		let customFiltersApplied = false;

		if (hasWhereStage && whereStage[1].$range) {
			const range = whereStage[1].$range;
			const tree = range.invalid ? null : this.internal.getSortedKeyTree(whereStage[0]);
			if (!tree) return [];
			if (!orderFieldStr || orderFieldStr === whereStage[0]) {
				return this.getDocumentsFromSortedTree(
					whereStage[0],
					tree,
					orderDirection,
					offsetCount,
					limitCount,
					range
				);
			}
			candidates = this.getDocumentsFromSortedTree(whereStage[0], tree, 'asc', 0, null, range);
			needsMatchCheck = false;
			customFiltersApplied = true;
		} else if (orderFieldStr && !hasWhereStage && !hasCriteria) {
			const sortedTree = this.internal.getSortedKeyTree(orderFieldStr);
			if (sortedTree) {
				return this.getDocumentsFromSortedTree(
					orderFieldStr,
					sortedTree,
					orderDirection,
					offsetCount,
					limitCount
				);
			}
			candidates = this.internal.getAllDocuments();
			needsMatchCheck = false;
		} else {
			const fields = hasWhereStage ? [whereStage[0]] : Object.keys(criteria as object);
			this.isExact = !hasWhereStage || whereStage?.[1].$equals !== undefined;
			const primaryKey = fields.find((field) => field === String(collection.primaryKey));
			const indexes = fields.filter(
				(field) =>
					collection.indexes.includes(field) || collection.multiEntryIndexes.includes(field)
			);

			if (primaryKey) {
				candidates = this.getDocumentsByPrimaryKey(primaryKey);
			} else if (indexes.length > 0) {
				if (hasWhereStage && whereStage[1].$allOf !== undefined) {
					candidates = this.getAllOfCandidates(whereStage[0], whereStage[1].$allOf);
					needsMatchCheck =
						!collection.multiEntryIndexes.includes(whereStage[0]) ||
						whereStage[1].$allOf.some((v) => v === null || typeof v === 'object');
				} else {
					const smallestMap = this.findSmallestMatchingMap(indexes);
					if (!smallestMap) return [];
					candidates = smallestMap.values();
					needsMatchCheck = !this.isExactIndexMatch(fields, indexes[0]);
				}
			} else if (!hasCriteria) {
				candidates = this.internal.getAllDocuments(); // Query all docs (for collection.filter/limit/offset)
				needsMatchCheck = false;
			} else {
				throw new Error('Ramify: No primary key or index fields found for the query');
			}
		}

		const hasCustomFilters = !customFiltersApplied && this.filterCallbacks.length > 0;
		const hasFilters = needsMatchCheck || hasCustomFilters;
		const matchesAll = (doc: T): boolean => {
			if (
				needsMatchCheck &&
				!(hasWhereStage ? this.matchesWhereStage(doc) : this.matchesCriteria(doc))
			) {
				return false;
			}
			return !hasCustomFilters || this.matchesFilters(doc);
		};

		// Stream lazily when unsorted + limited so we stop after offset + limit matches
		if (!orderFieldStr && limitCount !== null) {
			if (limitCount === 0) return [];
			const documents: T[] = [];
			let skipped = 0;
			for (const doc of candidates) {
				if (hasFilters && !matchesAll(doc)) continue;
				if (skipped < offsetCount) {
					skipped++;
					continue;
				}
				documents.push(doc);
				if (documents.length >= limitCount) break;
			}
			return documents;
		}

		let documents: T[] = Array.isArray(candidates) ? (candidates as T[]) : [...candidates];
		if (hasFilters) documents = documents.filter(matchesAll);

		if (orderFieldStr) {
			const isNested = orderFieldStr.includes('.');
			const isAsc = orderDirection === 'asc';
			documents.sort((a, b) => {
				const aRaw = isNested
					? getNestedValue(a as Record<string, unknown>, orderFieldStr)
					: (a as Record<string, unknown>)[orderFieldStr];
				const bRaw = isNested
					? getNestedValue(b as Record<string, unknown>, orderFieldStr)
					: (b as Record<string, unknown>)[orderFieldStr];
				return isAsc ? compareKeys(aRaw, bRaw) : compareKeys(bRaw, aRaw);
			});
		}

		if (offsetCount) documents = documents.slice(offsetCount);
		if (limitCount !== null) documents = documents.slice(0, limitCount);

		return documents;
	}

	private isExactIndexMatch(fields: string[], indexField: string): boolean {
		if (this.whereStage) {
			const [field, op] = this.whereStage;
			if (op.$equals !== undefined) {
				return (
					!this.collection.multiEntryIndexes.includes(field) &&
					op.$equals !== null &&
					typeof op.$equals !== 'object'
				);
			}
			return (
				Array.isArray(op.$anyOf) &&
				op.$anyOf.every((v) => v !== undefined && v !== null && typeof v !== 'object')
			);
		}

		if (fields.length !== 1 || this.collection.multiEntryIndexes.includes(indexField)) return false;
		const value = (this.criteria as Record<string, unknown>)[indexField];
		return value !== undefined && value !== null && typeof value !== 'object';
	}

	private getAllOfCandidates(field: string, values: unknown[]): T[] {
		if (values.length === 0) return [];

		let smallest: Map<unknown, T> | null = null;
		const others: Map<unknown, T>[] = [];

		for (const value of values) {
			const bucket = this.internal.getIndexBucket(field, normalizeKey(value));
			if (!bucket || bucket.size === 0) return [];
			if (!smallest || bucket.size < smallest.size) {
				if (smallest) others.push(smallest);
				smallest = bucket;
			} else {
				others.push(bucket);
			}
		}

		const results: T[] = [];
		for (const [pk, doc] of smallest!) {
			if (others.every((bucket) => bucket.has(pk))) results.push(doc);
		}
		return results;
	}

	private getDocumentsFromSortedTree(
		field: string,
		tree: BTree<unknown>,
		direction: 'asc' | 'desc',
		offset: number,
		limit: number | null,
		range?: RangeFilter
	): T[] {
		const documents: T[] = [];
		if (limit === 0) return documents;

		const isPrimary = field === String(this.collection.primaryKey);
		const isMulti = !isPrimary && this.collection.multiEntryIndexes.includes(field);
		const seenPks = isMulti ? new Set<unknown>() : null;
		let skipped = 0;

		const pushDoc = (doc: T): boolean => {
			if (seenPks) {
				const pk = doc[this.collection.primaryKey];
				if (seenPks.has(pk)) return true;
				seenPks.add(pk);
			}
			if (!this.matchesFilters(doc)) return true;
			if (skipped < offset) {
				skipped++;
				return true;
			}
			documents.push(doc);
			return limit === null || documents.length < limit;
		};

		tree.forEachRange(range ?? {}, direction, (key) => {
			if (range) {
				if (key === null || key === undefined) return direction === 'asc' ? false : true;
				if (typeof key !== range.expectedType) return true;
				if (typeof key === 'number' && Number.isNaN(key)) return true;
				if (range.startsWith !== undefined && !(key as string).startsWith(range.startsWith)) {
					return direction === 'asc' ? false : true;
				}
			}

			if (isPrimary) {
				const doc = this.internal.getPrimaryDocument(key);
				return doc ? pushDoc(doc) : true;
			}

			const docMap = this.internal.getIndexBucket(field, key);
			if (!docMap) return true;

			if (direction === 'asc' || docMap.size === 1) {
				for (const doc of docMap.values()) {
					if (!pushDoc(doc)) return false;
				}
			} else {
				const docs = [...docMap.values()];
				for (let i = docs.length - 1; i >= 0; i--) {
					if (!pushDoc(docs[i])) return false;
				}
			}
			return true;
		});

		return documents;
	}

	private getDocumentsByPrimaryKey(primaryKey: string): T[] {
		const documents: T[] = [];
		const key = this.getFieldValue(primaryKey);

		if (Array.isArray(key)) {
			for (const value of key as T[PK][]) {
				const document = this.internal.getPrimaryDocument(normalizeKey(value));
				if (document) documents.push(document);
			}
		} else if (key !== undefined) {
			const document = this.internal.getPrimaryDocument(normalizeKey(key));
			if (document) documents.push(document);
		}

		return documents;
	}

	private findSmallestMatchingMap(indexes: string[]): Map<any, T> | null {
		let smallestMap: Map<any, T> | null = null;

		for (const index of indexes) {
			const indexValue = this.getFieldValue(index);
			if (indexValue === undefined) continue;

			const currentMap = this.getMatchingMapForField(index, indexValue);
			if (!smallestMap || currentMap.size < smallestMap.size) smallestMap = currentMap;
		}

		return smallestMap;
	}

	private getMatchingMapForField(index: string, indexValue: any): Map<any, T> {
		if (Array.isArray(indexValue)) {
			const combinedMap = new Map<any, T>();
			for (const value of indexValue) {
				const matches = this.internal.getIndexBucket(index, normalizeKey(value));
				if (!matches) continue;
				for (const [idx, document] of matches) combinedMap.set(idx, document);
			}
			return combinedMap;
		}

		return this.internal.getIndexBucket(index, normalizeKey(indexValue)) ?? new Map<unknown, T>();
	}

	private getFieldValue(field: string): any {
		if (this.whereStage && this.whereStage[0] === field) {
			const op = this.whereStage[1];
			if (op.$equals !== undefined) return op.$equals;
			if (op.$anyOf !== undefined) return op.$anyOf;
			if (op.$allOf !== undefined) return op.$allOf;
		}
		if (this.criteria && field in (this.criteria as object)) return (this.criteria as any)[field];

		return undefined;
	}

	private matchesCriteria(document: T): boolean {
		return Object.entries(this.criteria as object).every(([field, value]) => {
			const nestedValue = getNestedValue(document as Record<string, unknown>, field);
			return this.compareValues(nestedValue, value, true);
		});
	}

	private compareValues(document: any, criteriaValue: any, isEvery: boolean = false): boolean {
		const isEqual = (a: any, b: any) => {
			if (a instanceof Date && b instanceof Date) {
				return a.getTime() === b.getTime();
			}
			return a === b;
		};

		if (Array.isArray(criteriaValue)) {
			if (Array.isArray(document)) {
				if (isEvery) {
					return (
						(this.isExact ? criteriaValue.length === document.length : true) &&
						criteriaValue.every((v) => document.some((d: any) => isEqual(d, v)))
					);
				}
				return criteriaValue.some((v) => document.some((d: any) => isEqual(d, v)));
			}

			return isEvery ? false : criteriaValue.some((v) => isEqual(document, v));
		}

		if (Array.isArray(document)) return document.some((d: any) => isEqual(d, criteriaValue));
		return isEqual(document, criteriaValue);
	}

	private matchesWhereStage(document: T): boolean {
		if (!this.whereStage) return true;
		const [field, operators] = this.whereStage;
		const nestedValue = getNestedValue(document as Record<string, unknown>, field);

		if (
			operators.$equals !== undefined &&
			!this.compareValues(nestedValue, operators.$equals, true)
		)
			return false;
		if (operators.$anyOf !== undefined && !this.compareValues(nestedValue, operators.$anyOf))
			return false;
		if (operators.$allOf !== undefined && !this.compareValues(nestedValue, operators.$allOf, true))
			return false;

		return true;
	}
}
