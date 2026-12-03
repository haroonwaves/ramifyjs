import { NotificationManager, type Observer } from '@/observer.js';
import { Query } from '@/query.js';
import type {
	Criteria,
	ExecutableStage,
	LimitedStage,
	NestedKeyOf,
	OffsetStage,
	OrderableStage,
	Schema,
	WhereStage,
	WhereStageNested,
} from '@/types';
import { cloneValue } from '@/utils/clone.js';
import { getNestedValue } from '@/utils/getNestedValue';
import { createLazyCloneProxy } from '@/utils/lazyCloneProxy.js';
import { normalizeKey } from '@/utils/normalizeKey.js';
import { BTree } from '@/utils/bTree.js';

/*
	data => Map<normalizedPk, document>
	indexMaps => {[index]: Map<normalizedValue, Map<normalizedPk, document>>}
	sortedPrimaryKeys / sortedIndexKeys => B+Trees of normalized keys for O(log N) maintenance and O(K) sorted pagination
*/

export type CollectionOperation = 'create' | 'update' | 'delete' | 'clear';

/**
 * Runtime assertion helper avoiding Node's built-in `assert` module for browser/edge compatibility.
 */
function assert(condition: unknown, message: string): asserts condition {
	if (!condition) throw new Error(message);
}

function isPrimitive(value: unknown): boolean {
	if (value === null || value === undefined) return true;
	const type = typeof value;
	return type === 'string' || type === 'number' || type === 'boolean' || value instanceof Date;
}

export class Collection<T = any, Pk extends keyof T = keyof T> {
	readonly collectionName: string;
	readonly primaryKey: Pk;
	readonly indexes: string[];
	readonly multiEntryIndexes: string[];
	private readonly allIndexes: string[];

	protected data: Map<any, T>;
	protected indexMaps: { [key: string]: Map<unknown, Map<unknown, T>> };
	private sortedIndexKeys: { [key: string]: BTree<unknown> };
	private sortedPrimaryKeys: BTree<unknown>;

	protected observer: NotificationManager<T[Pk] | undefined>;
	private batchOperationInProgress: boolean;

	constructor(collectionName: string, schema: Schema<T, Pk>) {
		this.collectionName = collectionName;
		this.primaryKey = schema.primaryKey;
		this.indexes = schema.indexes || [];
		this.multiEntryIndexes = schema.multiEntry || [];
		this.allIndexes = [...this.indexes, ...this.multiEntryIndexes];

		this.data = new Map();
		this.indexMaps = {};
		this.sortedIndexKeys = {};
		this.sortedPrimaryKeys = new BTree();
		for (const index of this.allIndexes) {
			this.indexMaps[index] = new Map();
			this.sortedIndexKeys[index] = new BTree();
		}

		this.observer = new NotificationManager<T[Pk] | undefined>(collectionName);
		this.batchOperationInProgress = false;
	}

	where<K extends keyof T>(field: K): WhereStage<T, K>;
	where<K extends NestedKeyOf<T>>(field: K): WhereStageNested<T, K>;
	where(criteria: Criteria<T>): ExecutableStage<T>;
	where(
		criteriaOrField: Criteria<T> | keyof T | NestedKeyOf<T>
	): WhereStage<T> | WhereStageNested<T, any> | ExecutableStage<T> {
		return new Query<T, Pk>(this, criteriaOrField);
	}

	put(document: T): T[Pk] {
		const rawKey = document[this.primaryKey];

		assert(
			isPrimitive(rawKey),
			`Ramify: Primary key "${String(this.primaryKey)}" must be a primitive value (string, number, boolean, Date). Got ${typeof rawKey}.`
		);

		const key = normalizeKey(rawKey);
		const exists = this.data.has(key);

		if (exists) {
			const oldDoc = this.data.get(key)!;
			for (const index of this.allIndexes) this.removeFromIndex(index, oldDoc);
		} else {
			this.sortedPrimaryKeys.insert(key);
		}

		const storedDoc: T = cloneValue(document);

		this.data.set(key, storedDoc);
		for (const index of this.allIndexes) this.addToIndex(index, storedDoc);

		if (!this.batchOperationInProgress) {
			this.observer.notify(exists ? 'update' : 'create', [rawKey]);
		}
		return rawKey;
	}

	bulkPut(documents: T[]) {
		const createdKeys: T[Pk][] = [];
		const updatedKeys: T[Pk][] = [];
		const results: T[Pk][] = [];

		this.runBatch(() => {
			for (const document of documents) {
				const rawKey = document[this.primaryKey];
				const exists = this.has(rawKey);
				this.put(document);
				results.push(rawKey);
				if (exists) {
					updatedKeys.push(rawKey);
				} else {
					createdKeys.push(rawKey);
				}
			}
		});

		if (createdKeys.length > 0) this.observer.notify('create', createdKeys);
		if (updatedKeys.length > 0) this.observer.notify('update', updatedKeys);
		return results;
	}

	add(document: T) {
		const key = document[this.primaryKey];
		const exists = this.has(key);
		if (exists)
			throw new Error(
				`Ramify: Document with primary key ${key as string} already exists in the collection`
			);

		return this.put(document);
	}

	bulkAdd(documents: T[]) {
		const results = this.runBatch(() => documents.map((document) => this.add(document)));
		this.observer.notify('create', results);
		return results;
	}

	get(key: T[Pk]): T | undefined {
		const value = this.data.get(normalizeKey(key));
		return value ? createLazyCloneProxy<T>(value) : undefined;
	}

	bulkGet(keys: Array<T[Pk]>): Array<T | undefined> {
		return keys.map((key) => this.get(key));
	}

	toArray(): T[] {
		return [...this.data.values()].map((item) => createLazyCloneProxy<T>(item));
	}

	update(key: T[Pk], changes: Partial<T>): T[Pk] | undefined {
		const normKey = normalizeKey(key);
		const oldData = this.data.get(normKey);
		if (!oldData) return;

		const isPrimaryKeyUpdate =
			changes[this.primaryKey] !== undefined && normalizeKey(changes[this.primaryKey]) !== normKey;

		if (isPrimaryKeyUpdate) {
			const nextRawKey = changes[this.primaryKey];
			assert(
				isPrimitive(nextRawKey),
				`Ramify: Primary key "${String(this.primaryKey)}" must be a primitive value (string, number, boolean, Date). Got ${typeof nextRawKey}.`
			);
			if (this.data.has(normalizeKey(nextRawKey))) {
				throw new Error(
					`Ramify: Document with primary key ${String(nextRawKey)} already exists in the collection`
				);
			}
		}

		const affectedIndexes: string[] = [];
		const unaffectedIndexes: string[] = [];
		if (isPrimaryKeyUpdate) {
			affectedIndexes.push(...this.allIndexes);
		} else {
			for (const idx of this.allIndexes) {
				if (idx.split('.')[0] in changes) affectedIndexes.push(idx);
				else unaffectedIndexes.push(idx);
			}
		}

		for (const idx of affectedIndexes) {
			this.removeFromIndex(idx, oldData);
		}

		if (isPrimaryKeyUpdate) {
			this.data.delete(normKey);
			this.sortedPrimaryKeys.remove(normKey);
		}

		const clonedChanges: Partial<T> = cloneValue(changes);
		const newData: T = { ...oldData, ...clonedChanges };

		const returnKey = isPrimaryKeyUpdate ? newData[this.primaryKey] : key;
		const newNormPk = isPrimaryKeyUpdate ? normalizeKey(returnKey) : normKey;

		this.data.set(newNormPk, newData);
		if (isPrimaryKeyUpdate) this.sortedPrimaryKeys.insert(newNormPk);
		for (const idx of affectedIndexes) this.addToIndex(idx, newData);
		for (const idx of unaffectedIndexes) this.refreshIndexReference(idx, newNormPk, newData);

		if (!this.batchOperationInProgress) this.observer.notify('update', [returnKey]);
		return returnKey;
	}

	bulkUpdate(keys: Array<T[Pk]>, changes: Partial<T>): Array<T[Pk] | undefined> {
		const results = this.runBatch(() => keys.map((key) => this.update(key, changes)));

		const updatedKeys = results.filter((k): k is T[Pk] => k !== undefined);
		if (updatedKeys.length > 0) {
			this.observer.notify('update', updatedKeys);
		}
		return results;
	}

	delete(key: T[Pk]): T[Pk] | undefined {
		const normKey = normalizeKey(key);
		const document = this.data.get(normKey);
		if (!document) return;

		this.data.delete(normKey);
		this.sortedPrimaryKeys.remove(normKey);
		for (const index of this.allIndexes) this.removeFromIndex(index, document);

		if (!this.batchOperationInProgress) this.observer.notify('delete', [key]);
		return key;
	}

	bulkDelete(keys: Array<T[Pk]>): Array<T[Pk] | undefined> {
		const results = this.runBatch(() => keys.map((key) => this.delete(key)));

		const deletedKeys = results.filter((k): k is T[Pk] => k !== undefined);
		if (deletedKeys.length > 0) {
			this.observer.notify('delete', deletedKeys);
		}
		return results;
	}

	clear(): void {
		this.data.clear();
		this.sortedPrimaryKeys.clear();
		for (const index of this.allIndexes) {
			this.indexMaps[index]?.clear();
			this.sortedIndexKeys[index]?.clear();
		}
		this.observer.notify('clear', []);
	}

	protected clearObservers(): void {
		this.observer.clear();
	}

	count(): number {
		return this.data.size;
	}

	keys(): Array<T[Pk]> {
		return [...this.data.values()].map((doc) => doc[this.primaryKey]);
	}

	has(key: T[Pk]): boolean {
		return this.data.has(normalizeKey(key));
	}

	filter(callback: (document: T) => boolean): ExecutableStage<T> {
		return new Query<T, Pk>(this, {}).filter((element: T) => callback(element));
	}

	each(callback: (document: T) => void): void {
		this.toArray().forEach((element) => callback(element));
	}

	sortBy(field: keyof T | NestedKeyOf<T>): OrderableStage<T> {
		return new Query<T, Pk>(this, {}).sortBy(field);
	}

	limit(count: number): LimitedStage<T> {
		return new Query<T, Pk>(this, {}).limit(count);
	}

	offset(count: number): OffsetStage<T> {
		return new Query<T, Pk>(this, {}).offset(count);
	}

	subscribe(cb: Observer<T[Pk] | undefined>) {
		return this.observer.subscribe(cb);
	}

	unsubscribe(cb: Observer<T[Pk] | undefined>) {
		return this.observer.unsubscribe(cb);
	}

	/**
	 * Internal helpers consumed by Query via `CollectionInternal`.
	 * Marked `protected` so they stay hidden from public Collection autocomplete without triggering unused-private hints.
	 */
	protected getSortedKeyTree(field: string): BTree<unknown> | null {
		if (field === String(this.primaryKey)) {
			return this.sortedPrimaryKeys;
		}
		return this.sortedIndexKeys[field] ?? null;
	}

	protected getPrimaryDocument(normalizedKey: unknown): T | undefined {
		return this.data.get(normalizedKey);
	}

	protected getIndexBucket(field: string, normalizedKey: unknown): Map<unknown, T> | undefined {
		return this.indexMaps[field]?.get(normalizedKey);
	}

	protected getAllDocuments(): IterableIterator<T> {
		return this.data.values();
	}

	protected runBatch<R>(fn: () => R): R {
		this.batchOperationInProgress = true;
		try {
			return fn();
		} finally {
			this.batchOperationInProgress = false;
		}
	}

	protected notifyObservers(type: CollectionOperation, keys: Array<T[Pk] | undefined>): void {
		this.observer.notify(type, keys);
	}

	private addToIndex(index: string, document: T): void {
		const value = getNestedValue(document as unknown as Record<string, unknown>, index);
		const indexMap = this.indexMaps[index];
		if (!indexMap) return;

		// Validate index values
		if (this.multiEntryIndexes.includes(index) && Array.isArray(value)) {
			// Validate each array element is primitive
			for (const entry of value) {
				assert(
					isPrimitive(entry),
					`Ramify: multiEntry index "${index}" array elements must be primitive values (string, number, boolean, Date). Got ${typeof entry}.`
				);
				this.addToMap(index, entry, document);
			}
		} else {
			// Regular indexes must have primitive values
			assert(
				isPrimitive(value),
				`Ramify: Index "${index}" must be a primitive value (string, number, boolean, Date). Got ${typeof value}.`
			);
			this.addToMap(index, value, document);
		}
	}

	private refreshIndexReference(index: string, normPk: unknown, document: T): void {
		const value = getNestedValue(document as unknown as Record<string, unknown>, index);
		const indexMap = this.indexMaps[index];
		if (!indexMap) return;

		if (this.multiEntryIndexes.includes(index) && Array.isArray(value)) {
			for (const entry of value) indexMap.get(normalizeKey(entry))?.set(normPk, document);
		} else {
			indexMap.get(normalizeKey(value))?.set(normPk, document);
		}
	}

	private removeFromIndex(index: string, document: T): void {
		const value = getNestedValue(document as unknown as Record<string, unknown>, index);
		const indexMap = this.indexMaps[index];
		if (!indexMap) return;

		if (this.multiEntryIndexes.includes(index) && Array.isArray(value)) {
			for (const entry of value) this.removeFromMap(index, entry, document);
		} else {
			this.removeFromMap(index, value, document);
		}
	}

	private addToMap(index: string, field: unknown, document: T): void {
		const normField = normalizeKey(field);
		const normPk = normalizeKey(document[this.primaryKey]);
		const indexMap = this.indexMaps[index];
		let documentsMap = indexMap.get(normField);
		if (!documentsMap) {
			documentsMap = new Map<unknown, T>();
			indexMap.set(normField, documentsMap);
			this.sortedIndexKeys[index]?.insert(normField);
		}
		documentsMap.set(normPk, document);
	}

	private removeFromMap(index: string, field: unknown, document: T): void {
		const normField = normalizeKey(field);
		const normPk = normalizeKey(document[this.primaryKey]);
		const indexMap = this.indexMaps[index];
		const documentsMap = indexMap?.get(normField);
		if (documentsMap) {
			documentsMap.delete(normPk);
			if (documentsMap.size === 0) {
				indexMap.delete(normField);
				this.sortedIndexKeys[index]?.remove(normField);
			}
		}
	}

	get _indexes() {
		return {
			primary: this.primaryKey,
			indexes: this.indexes,
			multiEntryIndexes: this.multiEntryIndexes,
		};
	}
}
