import { BTree, compareKeys } from '../src/utils/bTree';

describe('BTree', () => {
	test('inserts, searches, and iterates in ascending and descending order', () => {
		const tree = new BTree<number>(4);
		const values = [40, 10, 30, 20, 50, 5, 15, 25, 35, 45];

		for (const v of values) {
			expect(tree.insert(v)).toBe(true);
		}
		// Duplicate inserts return false and do not alter size
		expect(tree.insert(20)).toBe(false);
		expect(tree.size).toBe(values.length);

		for (const v of values) {
			expect(tree.has(v)).toBe(true);
		}
		expect(tree.has(999)).toBe(false);

		const sorted = [...values].sort((a, b) => a - b);
		expect(tree.toArray('asc')).toEqual(sorted);
		expect(tree.toArray('desc')).toEqual([...sorted].reverse());
	});

	test('supports early termination in forEach', () => {
		const tree = new BTree<number>(4);
		for (let i = 1; i <= 20; i++) tree.insert(i);

		const ascFirstThree: number[] = [];
		tree.forEach('asc', (k) => {
			ascFirstThree.push(k);
			return ascFirstThree.length < 3;
		});
		expect(ascFirstThree).toEqual([1, 2, 3]);

		const descFirstThree: number[] = [];
		tree.forEach('desc', (k) => {
			descFirstThree.push(k);
			return descFirstThree.length < 3;
		});
		expect(descFirstThree).toEqual([20, 19, 18]);
	});

	test('handles randomized insert and delete churn across multiple levels', () => {
		// Use small node size (4) to exercise splits, borrows, merges, and root collapses heavily
		const tree = new BTree<number>(4);
		const reference = new Set<number>();

		// Deterministic PRNG for reproducible test runs
		let seed = 1337;
		const nextInt = (max: number) => {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			return seed % max;
		};

		for (let step = 0; step < 3000; step++) {
			const val = nextInt(500);
			if (step < 1500 ? nextInt(3) !== 0 : nextInt(3) === 0) {
				const inserted = tree.insert(val);
				const expected = !reference.has(val);
				expect(inserted).toBe(expected);
				reference.add(val);
			} else {
				const removed = tree.remove(val);
				const expected = reference.has(val);
				expect(removed).toBe(expected);
				reference.delete(val);
			}

			if (step % 150 === 0) {
				const expectedSorted = [...reference].sort((a, b) => a - b);
				expect(tree.size).toBe(expectedSorted.length);
				expect(tree.toArray('asc')).toEqual(expectedSorted);
				expect(tree.toArray('desc')).toEqual([...expectedSorted].reverse());
			}
		}

		// Delete every remaining item and verify tree shrinks cleanly to empty
		for (const val of [...reference]) {
			expect(tree.remove(val)).toBe(true);
		}
		expect(tree.size).toBe(0);
		expect(tree.toArray('asc')).toEqual([]);
		expect(tree.toArray('desc')).toEqual([]);

		// Re-insert after full drain
		tree.insert(42);
		expect(tree.size).toBe(1);
		expect(tree.toArray('asc')).toEqual([42]);
	});

	test('clear resets the tree completely', () => {
		const tree = new BTree<string>(4);
		['delta', 'alpha', 'charlie', 'bravo', 'echo'].forEach((k) => tree.insert(k));
		tree.clear();

		expect(tree.size).toBe(0);
		expect(tree.has('alpha')).toBe(false);
		expect(tree.toArray()).toEqual([]);
	});

	test('compareKeys produces a consistent total order for primitives, null, and undefined', () => {
		const values = [undefined, null, 'b', 'a', 10, 2, true, false];
		const sorted = [...values].sort(compareKeys);
		expect(sorted).toEqual([false, true, 2, 10, 'a', 'b', null, undefined]);
	});

	test('forEachRange visits exact subranges in asc and desc order', () => {
		const tree = new BTree<number>(4);
		for (let i = 1; i <= 30; i++) tree.insert(i * 10);

		const collect = (range: Parameters<typeof tree.forEachRange>[0], dir: 'asc' | 'desc') => {
			const out: number[] = [];
			tree.forEachRange(range, dir, (k) => {
				out.push(k);
			});
			return out;
		};

		expect(
			collect(
				{
					hasLower: true,
					lower: 55,
					includeLower: true,
					hasUpper: true,
					upper: 95,
					includeUpper: true,
				},
				'asc'
			)
		).toEqual([60, 70, 80, 90]);

		expect(
			collect(
				{
					hasLower: true,
					lower: 60,
					includeLower: false,
					hasUpper: true,
					upper: 90,
					includeUpper: false,
				},
				'desc'
			)
		).toEqual([80, 70]);

		expect(collect({ hasLower: true, lower: 280, includeLower: true }, 'asc')).toEqual([
			280, 290, 300,
		]);
		expect(collect({ hasUpper: true, upper: 30, includeUpper: false }, 'desc')).toEqual([20, 10]);
		expect(collect({ hasLower: true, lower: 999 }, 'asc')).toEqual([]);
		expect(collect({ hasUpper: true, upper: 5 }, 'desc')).toEqual([]);
	});
});
