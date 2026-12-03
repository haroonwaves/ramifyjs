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
 **/

type WhereStageOperator = {
	$anyOf?: any[];
	$equals?: any;
	$allOf?: any[];
};

interface CollectionInternal<T, PK extends keyof T> {
	getSortedKeyTree(field: string): BTree<unknown> | null;
	getPrimaryDocument(normalizedKey: unknown): T | undefined;
	getIndexBucket(field: string, normalizedKey: unknown): Map<unknown, T> | undefined;
	getAllDocuments(): T[];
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
		const canReverseForLast =
			this.limitCount === null &&
			this.offsetCount === 0 &&
			orderFieldStr !== null &&
			this.whereStage === null &&
			Object.keys(this.criteria as object).length === 0 &&
			!this.collection.multiEntryIndexes.includes(orderFieldStr);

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

		// Fast path: stream directly from the B+Tree when sorting an indexed field or primary key
		if (orderFieldStr && !hasWhereStage && !hasCriteria) {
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
		}

		let documents: T[] = [];

		const fields = hasWhereStage ? [whereStage[0]] : Object.keys(criteria as object);

		this.isExact = !hasWhereStage || whereStage?.[1].$equals !== undefined;

		const primaryKey = fields.find((field) => field === String(collection.primaryKey));
		const indexes = fields.filter(
			(field) => collection.indexes.includes(field) || collection.multiEntryIndexes.includes(field)
		);

		if (primaryKey) {
			documents = this.getDocumentsByPrimaryKey(primaryKey); // Query by primary key
		} else if (indexes.length > 0) {
			documents = this.getDocumentsByIndexes(indexes); // Query by indexes
		} else if (Object.keys(criteria as object).length === 0) {
			documents = this.internal.getAllDocuments(); // Query all docs (for collection.filter(callback))
		} else {
			throw new Error('Ramify: No primary key or index fields found for the query');
		}

		if (hasWhereStage) {
			documents = documents.filter((document) => this.matchesWhereStage(document));
		} else if (primaryKey || indexes.length > 0) {
			documents = documents.filter((document) => this.matchesCriteria(document));
		}

		if (this.filterCallbacks.length > 0) {
			documents = documents.filter((document) => this.matchesFilters(document));
		}

		if (orderField) {
			const fieldStr = String(orderField);
			const isNested = fieldStr.includes('.');
			const isAsc = orderDirection === 'asc';
			documents.sort((a, b) => {
				const aRaw = isNested
					? getNestedValue(a as Record<string, unknown>, fieldStr)
					: (a as Record<string, unknown>)[fieldStr];
				const bRaw = isNested
					? getNestedValue(b as Record<string, unknown>, fieldStr)
					: (b as Record<string, unknown>)[fieldStr];
				return isAsc ? compareKeys(aRaw, bRaw) : compareKeys(bRaw, aRaw);
			});
		}

		if (offsetCount) documents = documents.slice(offsetCount);
		if (limitCount !== null) documents = documents.slice(0, limitCount);

		return documents;
	}

	private getDocumentsFromSortedTree(
		field: string,
		tree: BTree<unknown>,
		direction: 'asc' | 'desc',
		offset: number,
		limit: number | null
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

		tree.forEach(direction, (key) => {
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

	private getDocumentsByIndexes(indexes: string[]): T[] {
		const smallestMap = this.findSmallestMatchingMap(indexes);
		if (!smallestMap) return [];
		return [...smallestMap.values()];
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
