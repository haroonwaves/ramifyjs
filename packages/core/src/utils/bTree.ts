/**
 * Strict total-order comparator for primitive index and primary keys.
 * Places `null` after defined values and `undefined` last.
 */
export function compareKeys(a: unknown, b: unknown): number {
	if (a === b) return 0;

	const typeA = typeof a;
	const typeB = typeof b;

	if (typeA === 'string' && typeB === 'string') {
		return (a as string) < (b as string) ? -1 : 1;
	}

	if (typeA === 'number' && typeB === 'number') {
		const na = a as number;
		const nb = b as number;
		if (Number.isNaN(na)) return Number.isNaN(nb) ? 0 : 1;
		if (Number.isNaN(nb)) return -1;
		return na - nb;
	}

	if (a === undefined) return 1;
	if (b === undefined) return -1;
	if (a === null) return 1;
	if (b === null) return -1;

	if (a instanceof Date && b instanceof Date) {
		return a.getTime() - b.getTime();
	}
	if (a instanceof Date) {
		return typeB === 'number' ? a.getTime() - (b as number) : 'number' < typeB ? -1 : 1;
	}
	if (b instanceof Date) {
		return typeA === 'number' ? (a as number) - b.getTime() : typeA < 'number' ? -1 : 1;
	}

	if (typeA !== typeB) {
		return typeA < typeB ? -1 : 1;
	}

	return (a as boolean) < (b as boolean) ? -1 : 1;
}

interface LeafNode<K> {
	isLeaf: true;
	keys: K[];
	next: LeafNode<K> | null;
	prev: LeafNode<K> | null;
}

interface InternalNode<K> {
	isLeaf: false;
	keys: K[];
	children: BTreeNode<K>[];
}

type BTreeNode<K> = LeafNode<K> | InternalNode<K>;

interface PathEntry<K> {
	node: InternalNode<K>;
	childIndex: number;
}

function binarySearchExact<K>(
	arr: K[],
	target: K,
	compare: (a: K, b: K) => number
): { found: boolean; index: number } {
	let low = 0;
	let high = arr.length - 1;

	while (low <= high) {
		const mid = (low + high) >>> 1;
		const cmp = compare(arr[mid], target);
		if (cmp < 0) {
			low = mid + 1;
		} else if (cmp > 0) {
			high = mid - 1;
		} else {
			return { found: true, index: mid };
		}
	}

	return { found: false, index: low };
}

/**
 * Returns the index of the first key strictly greater than `target`,
 * which equals the child branch index in an internal B+Tree node.
 */
function upperBound<K>(arr: K[], target: K, compare: (a: K, b: K) => number): number {
	let low = 0;
	let high = arr.length;

	while (low < high) {
		const mid = (low + high) >>> 1;
		if (compare(arr[mid], target) <= 0) {
			low = mid + 1;
		} else {
			high = mid;
		}
	}

	return low;
}

export interface BTreeRange<K = unknown> {
	lower?: K;
	hasLower?: boolean;
	includeLower?: boolean;
	upper?: K;
	hasUpper?: boolean;
	includeUpper?: boolean;
}

/**
 * Balanced B+Tree storing unique sorted keys with doubly-linked leaf nodes
 * for O(log N) inserts/deletes and O(1)-per-step forward/reverse iteration.
 */
export class BTree<K = unknown> {
	private readonly maxKeys: number;
	private readonly minKeys: number;
	private readonly compare: (a: K, b: K) => number;

	private root: BTreeNode<K>;
	private firstLeaf: LeafNode<K>;
	private lastLeaf: LeafNode<K>;
	private _size = 0;

	constructor(maxKeys = 64, compare: (a: K, b: K) => number = compareKeys) {
		const evenMax = Math.max(4, maxKeys + (maxKeys % 2));
		this.maxKeys = evenMax;
		this.minKeys = evenMax >>> 1;
		this.compare = compare;

		const emptyLeaf = this.createLeaf();
		this.root = emptyLeaf;
		this.firstLeaf = emptyLeaf;
		this.lastLeaf = emptyLeaf;
	}

	get size(): number {
		return this._size;
	}

	has(key: K): boolean {
		const { leaf } = this.findLeaf(key);
		return binarySearchExact(leaf.keys, key, this.compare).found;
	}

	insert(key: K): boolean {
		const { leaf, path } = this.findLeaf(key);
		const { found, index } = binarySearchExact(leaf.keys, key, this.compare);
		if (found) return false;

		leaf.keys.splice(index, 0, key);
		this._size++;

		if (leaf.keys.length > this.maxKeys) {
			this.splitAfterInsert(leaf, path);
		}
		return true;
	}

	remove(key: K): boolean {
		const { leaf, path } = this.findLeaf(key);
		const { found, index } = binarySearchExact(leaf.keys, key, this.compare);
		if (!found) return false;

		leaf.keys.splice(index, 1);
		this._size--;

		if (leaf !== this.root && leaf.keys.length < this.minKeys) {
			this.rebalanceAfterRemove(path);
		}
		return true;
	}

	clear(): void {
		const emptyLeaf = this.createLeaf();
		this.root = emptyLeaf;
		this.firstLeaf = emptyLeaf;
		this.lastLeaf = emptyLeaf;
		this._size = 0;
	}

	/**
	 * Visits keys in sorted order (`asc` or `desc`).
	 * Stops immediately if `visitor` returns `false`.
	 */
	forEach(direction: 'asc' | 'desc', visitor: (key: K) => boolean | void): void {
		if (direction === 'asc') {
			let leaf: LeafNode<K> | null = this.firstLeaf;
			while (leaf) {
				const { keys } = leaf;
				for (let i = 0; i < keys.length; i++) {
					if (visitor(keys[i]) === false) return;
				}
				leaf = leaf.next;
			}
			return;
		}

		let leaf: LeafNode<K> | null = this.lastLeaf;
		while (leaf) {
			const { keys } = leaf;
			for (let i = keys.length - 1; i >= 0; i--) {
				if (visitor(keys[i]) === false) return;
			}
			leaf = leaf.prev;
		}
	}

	/**
	 * Visits keys within `range` in sorted order (`asc` or `desc`) in O(log N + K).
	 * Stops immediately if `visitor` returns `false`.
	 */
	forEachRange(
		range: BTreeRange<K>,
		direction: 'asc' | 'desc',
		visitor: (key: K) => boolean | void
	): void {
		if (!range.hasLower && !range.hasUpper) {
			this.forEach(direction, visitor);
			return;
		}

		if (direction === 'asc') {
			let leaf: LeafNode<K> | null = range.hasLower
				? this.findLeaf(range.lower as K).leaf
				: this.firstLeaf;
			let startIdx = 0;

			if (range.hasLower && leaf) {
				const { found, index } = binarySearchExact(leaf.keys, range.lower as K, this.compare);
				startIdx = found && range.includeLower === false ? index + 1 : index;
			}

			while (leaf) {
				const { keys } = leaf;
				for (let i = startIdx; i < keys.length; i++) {
					const key = keys[i];
					if (range.hasUpper) {
						const cmp = this.compare(key, range.upper as K);
						if (cmp > 0 || (cmp === 0 && range.includeUpper === false)) return;
					}
					if (visitor(key) === false) return;
				}
				leaf = leaf.next;
				startIdx = 0;
			}
			return;
		}

		let leaf: LeafNode<K> | null = range.hasUpper
			? this.findLeaf(range.upper as K).leaf
			: this.lastLeaf;
		let startIdx = leaf ? leaf.keys.length - 1 : -1;

		if (range.hasUpper && leaf) {
			const { found, index } = binarySearchExact(leaf.keys, range.upper as K, this.compare);
			startIdx = found ? (range.includeUpper === false ? index - 1 : index) : index - 1;
		}

		while (leaf) {
			const { keys } = leaf;
			for (let i = Math.min(startIdx, keys.length - 1); i >= 0; i--) {
				const key = keys[i];
				if (range.hasLower) {
					const cmp = this.compare(key, range.lower as K);
					if (cmp < 0 || (cmp === 0 && range.includeLower === false)) return;
				}
				if (visitor(key) === false) return;
			}
			leaf = leaf.prev;
			startIdx = leaf ? leaf.keys.length - 1 : -1;
		}
	}

	toArray(direction: 'asc' | 'desc' = 'asc'): K[] {
		const out: K[] = [];
		this.forEach(direction, (key) => {
			out.push(key);
		});
		return out;
	}

	private createLeaf(): LeafNode<K> {
		return { isLeaf: true, keys: [], next: null, prev: null };
	}

	private findLeaf(key: K): { leaf: LeafNode<K>; path: PathEntry<K>[] } {
		const path: PathEntry<K>[] = [];
		let node = this.root;

		while (!node.isLeaf) {
			const childIndex = upperBound(node.keys, key, this.compare);
			path.push({ node, childIndex });
			node = node.children[childIndex];
		}

		return { leaf: node, path };
	}

	private splitAfterInsert(leaf: LeafNode<K>, path: PathEntry<K>[]): void {
		const mid = leaf.keys.length >>> 1;
		const rightLeaf: LeafNode<K> = {
			isLeaf: true,
			keys: leaf.keys.splice(mid),
			next: leaf.next,
			prev: leaf,
		};

		if (leaf.next) {
			leaf.next.prev = rightLeaf;
		} else {
			this.lastLeaf = rightLeaf;
		}
		leaf.next = rightLeaf;

		let promotedKey = rightLeaf.keys[0];
		let rightChild: BTreeNode<K> = rightLeaf;

		for (let i = path.length - 1; i >= 0; i--) {
			const { node: parent, childIndex } = path[i];
			parent.keys.splice(childIndex, 0, promotedKey);
			parent.children.splice(childIndex + 1, 0, rightChild);

			if (parent.keys.length <= this.maxKeys) {
				return;
			}

			const splitIdx = parent.keys.length >>> 1;
			const nextPromoted = parent.keys[splitIdx];
			const rightInternal: InternalNode<K> = {
				isLeaf: false,
				keys: parent.keys.splice(splitIdx + 1),
				children: parent.children.splice(splitIdx + 1),
			};
			parent.keys.pop();

			promotedKey = nextPromoted;
			rightChild = rightInternal;
		}

		const leftRoot = this.root;
		this.root = {
			isLeaf: false,
			keys: [promotedKey],
			children: [leftRoot, rightChild],
		};
	}

	private rebalanceAfterRemove(path: PathEntry<K>[]): void {
		for (let i = path.length - 1; i >= 0; i--) {
			const { node: parent, childIndex } = path[i];
			const child = parent.children[childIndex];

			if (child.keys.length >= this.minKeys) {
				return;
			}

			const merged = child.isLeaf
				? this.rebalanceLeaf(parent, childIndex, child)
				: this.rebalanceInternal(parent, childIndex, child);

			if (!merged) return;
		}

		if (!this.root.isLeaf && this.root.keys.length === 0) {
			this.root = this.root.children[0];
		}
	}

	private rebalanceLeaf(parent: InternalNode<K>, childIndex: number, leaf: LeafNode<K>): boolean {
		const left = childIndex > 0 ? (parent.children[childIndex - 1] as LeafNode<K>) : null;
		if (left && left.keys.length > this.minKeys) {
			leaf.keys.unshift(left.keys.pop()!);
			parent.keys[childIndex - 1] = leaf.keys[0];
			return false;
		}

		const right =
			childIndex < parent.children.length - 1
				? (parent.children[childIndex + 1] as LeafNode<K>)
				: null;
		if (right && right.keys.length > this.minKeys) {
			leaf.keys.push(right.keys.shift()!);
			parent.keys[childIndex] = right.keys[0];
			return false;
		}

		if (left) {
			this.mergeLeaves(parent, childIndex - 1, left, leaf);
		} else if (right) {
			this.mergeLeaves(parent, childIndex, leaf, right);
		}
		return true;
	}

	private mergeLeaves(
		parent: InternalNode<K>,
		leftIndex: number,
		left: LeafNode<K>,
		right: LeafNode<K>
	): void {
		left.keys.push(...right.keys);
		left.next = right.next;
		if (right.next) {
			right.next.prev = left;
		} else {
			this.lastLeaf = left;
		}
		parent.keys.splice(leftIndex, 1);
		parent.children.splice(leftIndex + 1, 1);
	}

	private rebalanceInternal(
		parent: InternalNode<K>,
		childIndex: number,
		node: InternalNode<K>
	): boolean {
		const left = childIndex > 0 ? (parent.children[childIndex - 1] as InternalNode<K>) : null;
		if (left && left.keys.length > this.minKeys) {
			node.keys.unshift(parent.keys[childIndex - 1]);
			parent.keys[childIndex - 1] = left.keys.pop()!;
			node.children.unshift(left.children.pop()!);
			return false;
		}

		const right =
			childIndex < parent.children.length - 1
				? (parent.children[childIndex + 1] as InternalNode<K>)
				: null;
		if (right && right.keys.length > this.minKeys) {
			node.keys.push(parent.keys[childIndex]);
			parent.keys[childIndex] = right.keys.shift()!;
			node.children.push(right.children.shift()!);
			return false;
		}

		if (left) {
			this.mergeInternal(parent, childIndex - 1, left, node);
		} else if (right) {
			this.mergeInternal(parent, childIndex, node, right);
		}
		return true;
	}

	private mergeInternal(
		parent: InternalNode<K>,
		leftIndex: number,
		left: InternalNode<K>,
		right: InternalNode<K>
	): void {
		left.keys.push(parent.keys[leftIndex], ...right.keys);
		left.children.push(...right.children);
		parent.keys.splice(leftIndex, 1);
		parent.children.splice(leftIndex + 1, 1);
	}
}
