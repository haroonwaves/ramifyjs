import { createUserStore, seedUsers, type User } from './helpers';
import { Ramify, defineCollection, type ExecutableStage } from '../dist/index.js';

describe('Collection – Query pipeline', () => {
	let db: ReturnType<typeof createUserStore>;

	beforeEach(() => {
		db = createUserStore();
		seedUsers(db);
	});

	/* ================================================================== */
	/*  where(criteria)  –  object form                                   */
	/* ================================================================== */

	describe('where(criteriaObject)', () => {
		test('matches a single indexed field exactly', () => {
			const result = db.users.where({ name: 'Alice' }).toArray();
			expect(result).toHaveLength(1);
			expect(result[0].id).toBe(1);
		});

		test('matches a boolean index', () => {
			const active = db.users.where({ active: true }).toArray();
			expect(active).toHaveLength(3); // Alice, Cara, Daniel
		});

		test('matches a numeric index', () => {
			const age25 = db.users.where({ age: 25 }).toArray();
			expect(age25).toHaveLength(1);
			expect(age25[0].name).toBe('Alice');
		});

		test('matches exact array values on a multiEntry field', () => {
			// Exact match: roles must be exactly ['admin']
			const adminOnly = db.users.where({ roles: ['admin'] }).toArray();
			expect(adminOnly).toHaveLength(1);
			expect(adminOnly[0].id).toBe(1); // Alice has ['admin'], Daniel has ['admin', 'ops']
		});

		test('multi-criteria narrows the result set', () => {
			const result = db.users.where({ name: 'Alice', active: true }).toArray();
			expect(result).toHaveLength(1);
			expect(result[0].id).toBe(1);
		});

		test('multi-criteria that matches nobody returns empty', () => {
			const result = db.users.where({ name: 'Alice', active: false }).toArray();
			expect(result).toHaveLength(0);
		});

		test('throws when all criteria fields are non-indexed', () => {
			expect(() =>
				(
					db.users.where({
						stats: { score: 10, level: 1 },
					} as any) as unknown as ExecutableStage<User>
				).toArray()
			).toThrow();
		});

		test('matches falsy boolean (active: false)', () => {
			const activeFalse = db.users.where({ active: false }).toArray();
			expect(activeFalse).toHaveLength(1);
			expect(activeFalse[0]?.name).toBe('Bob');
		});

		test('matches falsy numeric 0 and empty string', () => {
			const store = new Ramify().createStore({
				items: defineCollection<{ id: number; count: number; tag: string }>()({
					primaryKey: 'id',
					indexes: ['count', 'tag'],
				}),
			});

			store.items.add({ id: 1, count: 0, tag: '' });
			store.items.add({ id: 2, count: 5, tag: 'hello' });

			expect(store.items.where({ count: 0 }).count()).toBe(1);
			expect(store.items.where({ tag: '' }).count()).toBe(1);
			expect(store.items.where({ count: 0, tag: '' }).count()).toBe(1);
		});
	});

	/* ================================================================== */
	/*  where(field)  –  string form                                      */
	/* ================================================================== */

	describe('where(field).equals()', () => {
		test('finds documents by index value', () => {
			const result = db.users.where('name').equals('Bob').toArray();
			expect(result).toHaveLength(1);
			expect(result[0].age).toBe(30);
		});

		test('returns empty array when no match', () => {
			expect(db.users.where('name').equals('Nobody').toArray()).toHaveLength(0);
		});

		test('equals matches falsy values (false, 0, "")', () => {
			const store = new Ramify().createStore({
				items: defineCollection<{ id: number; active: boolean; count: number; tag: string }>()({
					primaryKey: 'id',
					indexes: ['active', 'count', 'tag'],
				}),
			});

			store.items.add({ id: 1, active: false, count: 0, tag: '' });

			expect(store.items.where('active').equals(false).count()).toBe(1);
			expect(store.items.where('count').equals(0).count()).toBe(1);
			expect(store.items.where('tag').equals('').count()).toBe(1);
		});

		test('equals matches Date instances by timestamp equality', () => {
			const store = new Ramify().createStore({
				events: defineCollection<{ id: number; createdAt: Date }>()({
					primaryKey: 'id',
					indexes: ['createdAt'],
				}),
			});

			store.events.add({ id: 1, createdAt: new Date('2026-06-15T12:00:00Z') });

			expect(store.events.where('createdAt').equals(new Date('2026-06-15T12:00:00Z')).count()).toBe(
				1
			);
			expect(store.events.where({ createdAt: new Date('2026-06-15T12:00:00Z') }).count()).toBe(1);
		});

		test('throws for a non-indexed field', () => {
			expect(() => db.users.where('stats' as any).equals('x')).toThrow(
				/not a primary key or an index/i
			);
		});
	});

	describe('where(field).anyOf()', () => {
		test('matches any of the given values (regular index)', () => {
			const result = db.users.where('age').anyOf([25, 40]).toArray();
			expect(result).toHaveLength(2);
			expect(result.map((u) => u.name).sort()).toEqual(['Alice', 'Daniel']);
		});

		test('matches any of the given values (multiEntry index)', () => {
			const result = db.users.where('roles').anyOf(['admin', 'editor']).toArray();
			// Alice (admin), Bob (editor), Daniel (admin, ops) = 3 unique docs
			expect(result).toHaveLength(3);
		});

		test('returns empty when no values match', () => {
			expect(db.users.where('name').anyOf(['Nobody', 'Ghost']).toArray()).toHaveLength(0);
		});
	});

	describe('where(field).allOf()', () => {
		test('matches documents that contain all specified values in a multiEntry field', () => {
			// Daniel has roles: ['admin', 'ops']
			const result = db.users.where('roles').allOf(['admin', 'ops']).toArray();
			expect(result).toHaveLength(1);
			expect(result[0].name).toBe('Daniel');
		});

		test('does not match when only some values are present', () => {
			// Nobody has both 'admin' and 'editor'
			const result = db.users.where('roles').allOf(['admin', 'editor']).toArray();
			expect(result).toHaveLength(0);
		});

		test('handles empty, duplicate, and missing-key allOf queries cleanly', () => {
			expect(db.users.where('roles').allOf([]).toArray()).toHaveLength(0);
			expect(db.users.where('roles').allOf(['admin', 'missing-role']).toArray()).toHaveLength(0);
			expect(
				db.users
					.where('roles')
					.allOf(['admin', 'admin'])
					.toArray()
					.map((u) => u.name)
					.sort()
			).toEqual(['Alice', 'Daniel']);
			expect(db.users.where('roles').allOf(['admin', 'ops']).limit(1).toArray()).toHaveLength(1);
		});
	});

	/* ================================================================== */
	/*  where(primaryKey)                                                 */
	/* ================================================================== */

	describe('where(primaryKey)', () => {
		test('equals finds by primary key', () => {
			const result = db.users.where('id').equals(3).toArray();
			expect(result).toHaveLength(1);
			expect(result[0].name).toBe('Cara');
		});

		test('anyOf finds multiple documents by primary key', () => {
			const result = db.users.where('id').anyOf([1, 4]).toArray();
			expect(result).toHaveLength(2);
		});
	});

	/* ================================================================== */
	/*  sortBy / reverse                                                  */
	/* ================================================================== */

	describe('sortBy() / reverse()', () => {
		test('sorts documents ascending by default', () => {
			const sorted = db.users.sortBy('age').toArray();
			const ages = sorted.map((u) => u.age);
			expect(ages).toEqual([22, 25, 30, 40]);
		});

		test('sorts descending with reverse()', () => {
			const sorted = db.users.sortBy('age').reverse().toArray();
			const ages = sorted.map((u) => u.age);
			expect(ages).toEqual([40, 30, 25, 22]);
		});

		test('sorts string fields lexicographically', () => {
			const sorted = db.users.sortBy('name').toArray();
			const names = sorted.map((u) => u.name);
			expect(names).toEqual(['Alice', 'Bob', 'Cara', 'Daniel']);
		});

		test('sorts nested fields ascending and descending', () => {
			const customStore = new Ramify().createStore({
				items: defineCollection<{ id: number; nested: { val: number } }>()({
					primaryKey: 'id',
					indexes: ['nested.val'],
				}),
			});
			customStore.items.put({ id: 1, nested: { val: 50 } });
			customStore.items.put({ id: 2, nested: { val: 10 } });
			customStore.items.put({ id: 3, nested: { val: 30 } });

			const asc = customStore.items.sortBy('nested.val').toArray();
			expect(asc.map((i) => i.nested.val)).toEqual([10, 30, 50]);

			const desc = customStore.items.sortBy('nested.val').reverse().toArray();
			expect(desc.map((i) => i.nested.val)).toEqual([50, 30, 10]);
		});

		test('throws an error when sorting by a non-indexed field', () => {
			expect(() => db.users.sortBy('stats')).toThrow(
				'Ramify: Cannot sort by "stats". Field is not a primary key or an index.'
			);
		});

		test('sorts by primary key with limit and offset via B+Tree fast path', () => {
			const asc = db.users.sortBy('id').limit(2).toArray();
			expect(asc.map((u) => u.id)).toEqual([1, 2]);

			const ascOffset = db.users.sortBy('id').limit(2).offset(1).toArray();
			expect(ascOffset.map((u) => u.id)).toEqual([2, 3]);

			const desc = db.users.sortBy('id').reverse().limit(2).toArray();
			expect(desc.map((u) => u.id)).toEqual([4, 3]);
		});

		test('maintains sorted B+Tree index across add, update, primary key change, delete, and clear', () => {
			const store = new Ramify().createStore({
				items: defineCollection<{ id: number; score: number; tags: string[] }>()({
					primaryKey: 'id',
					indexes: ['score'],
					multiEntry: ['tags'],
				}),
			});

			store.items.bulkAdd([
				{ id: 1, score: 100, tags: ['b', 'a'] },
				{ id: 2, score: 50, tags: ['c'] },
				{ id: 3, score: 75, tags: ['a', 'c'] },
				{ id: 4, score: 75, tags: ['b'] },
			]);

			expect(
				store.items
					.sortBy('score')
					.toArray()
					.map((i) => i.score)
			).toEqual([50, 75, 75, 100]);

			// Multi-entry sort deduplicates documents appearing under multiple keys
			expect(store.items.sortBy('tags').toArray()).toHaveLength(4);
			expect(
				store.items
					.sortBy('tags')
					.reverse()
					.limit(2)
					.toArray()
					.map((i) => i.id)
			).toHaveLength(2);

			// Update indexed score and primary key
			store.items.update(2, { score: 120 });
			store.items.update(1, { id: 10 });
			expect(
				store.items
					.sortBy('score')
					.toArray()
					.map((i) => i.score)
			).toEqual([75, 75, 100, 120]);
			expect(
				store.items
					.sortBy('id')
					.toArray()
					.map((i) => i.id)
			).toEqual([2, 3, 4, 10]);

			// Delete item
			store.items.delete(10);
			expect(
				store.items
					.sortBy('score')
					.toArray()
					.map((i) => i.score)
			).toEqual([75, 75, 120]);
			expect(
				store.items
					.sortBy('id')
					.toArray()
					.map((i) => i.id)
			).toEqual([2, 3, 4]);

			// Clear resets sorted B+Trees
			store.items.clear();
			expect(store.items.sortBy('id').toArray()).toEqual([]);
			expect(store.items.sortBy('score').toArray()).toEqual([]);
		});
	});

	/* ================================================================== */
	/*  limit / offset                                                    */
	/* ================================================================== */

	describe('limit() / offset()', () => {
		test('limit caps the number of returned documents', () => {
			const result = db.users.sortBy('age').limit(2).toArray();
			expect(result).toHaveLength(2);
			expect(result[0].age).toBe(22);
			expect(result[1].age).toBe(25);
		});

		test('offset skips the first N documents (in either limit/offset order)', () => {
			const limitFirst = db.users.sortBy('age').limit(2).offset(1).toArray();
			expect(limitFirst).toHaveLength(2);
			expect(limitFirst[0].age).toBe(25);

			const offsetFirst = db.users.sortBy('age').offset(1).limit(2).toArray();
			expect(offsetFirst).toHaveLength(2);
			expect(offsetFirst[0].age).toBe(25);
		});

		test('offset larger than result set returns empty', () => {
			const result = db.users.sortBy('age').limit(10).offset(100).toArray();
			expect(result).toHaveLength(0);
		});

		test('collection-level limit and offset work', () => {
			const limited = db.users.limit(2).toArray();
			expect(limited).toHaveLength(2);

			const offset = db.users.offset(3).toArray();
			expect(offset).toHaveLength(1);
		});

		test('streamed index limit and offset work without sortBy', () => {
			// Active users: Alice(1), Cara(3), Daniel(4)
			const activeLimited = db.users.where('active').equals(true).limit(2).toArray();
			expect(activeLimited).toHaveLength(2);
			expect(activeLimited.every((u) => u.active)).toBe(true);

			const activeOffset = db.users.where('active').equals(true).limit(2).offset(1).toArray();
			expect(activeOffset).toHaveLength(2);

			const anyOfLimited = db.users.where('roles').anyOf(['admin', 'ops']).limit(2).toArray();
			// Alice and Daniel match (unique despite Daniel matching both roles)
			expect(anyOfLimited.map((u) => u.name).sort()).toEqual(['Alice', 'Daniel']);

			expect(db.users.where('active').equals(true).limit(0).toArray()).toEqual([]);
		});
	});

	/* ================================================================== */
	/*  filter                                                            */
	/* ================================================================== */

	describe('filter()', () => {
		test('filters within a where result', () => {
			const result = db.users
				.where({ active: true })
				.filter((u) => u.age > 24)
				.toArray();
			// Active users: Alice(25), Cara(22), Daniel(40) → age > 24: Alice, Daniel
			expect(result).toHaveLength(2);
		});

		test('chains with sortBy + limit + offset', () => {
			// Active users: Cara(22), Alice(25), Daniel(40)
			const asc = db.users
				.filter((u) => u.active)
				.sortBy('age')
				.limit(2)
				.offset(1)
				.toArray();
			expect(asc.map((u) => u.name)).toEqual(['Alice', 'Daniel']);

			const desc = db.users
				.filter((u) => u.active)
				.sortBy('age')
				.reverse()
				.limit(1)
				.toArray();
			expect(desc.map((u) => u.name)).toEqual(['Daniel']);

			const filteredWhere = db.users
				.where({ active: true })
				.filter((u) => u.age >= 25)
				.sortBy('age')
				.reverse()
				.limit(1)
				.offset(1)
				.toArray();
			expect(filteredWhere.map((u) => u.name)).toEqual(['Alice']);
		});
	});

	/* ================================================================== */
	/*  first / last / count                                              */
	/* ================================================================== */

	describe('first() / last() / count()', () => {
		test('first returns the first matching document', () => {
			const first = db.users.sortBy('age').first();
			expect(first).toBeDefined();
			expect(first!.age).toBe(22);
		});

		test('last returns the last matching document', () => {
			const last = db.users.sortBy('age').last();
			expect(last).toBeDefined();
			expect(last!.age).toBe(40);

			const reversedLast = db.users.sortBy('age').reverse().last();
			expect(reversedLast!.age).toBe(22);

			const limitedLast = db.users.sortBy('age').limit(2).last();
			expect(limitedLast!.age).toBe(25);
		});

		test('first and last respect limit(0)', () => {
			expect(db.users.sortBy('age').limit(0).first()).toBeUndefined();
			expect(db.users.sortBy('age').limit(0).last()).toBeUndefined();
		});

		test('where().sortBy() matches B+Tree order for null, undefined, and Date', () => {
			type Row = { id: number; group: string; rank: number | null | undefined; createdAt: Date };
			const store = new Ramify().createStore({
				rows: defineCollection<Row>()({
					primaryKey: 'id',
					indexes: ['group', 'rank', 'createdAt'],
				}),
			});
			store.rows.bulkAdd([
				{ id: 1, group: 'a', rank: undefined, createdAt: new Date(3000) },
				{ id: 2, group: 'a', rank: 20, createdAt: new Date(1000) },
				{ id: 3, group: 'a', rank: null, createdAt: new Date(4000) },
				{ id: 4, group: 'a', rank: 5, createdAt: new Date(2000) },
			]);

			const directRank = store.rows
				.sortBy('rank')
				.toArray()
				.map((r) => r.id);
			const filteredRank = store.rows
				.where('group')
				.equals('a')
				.sortBy('rank')
				.toArray()
				.map((r) => r.id);
			expect(directRank).toEqual([4, 2, 3, 1]);
			expect(filteredRank).toEqual(directRank);

			const directDateDesc = store.rows
				.sortBy('createdAt')
				.reverse()
				.toArray()
				.map((r) => r.id);
			const filteredDateDesc = store.rows
				.where('group')
				.equals('a')
				.sortBy('createdAt')
				.reverse()
				.toArray()
				.map((r) => r.id);
			expect(directDateDesc).toEqual([3, 1, 4, 2]);
			expect(filteredDateDesc).toEqual(directDateDesc);
		});

		test('first returns undefined on empty result', () => {
			expect(db.users.where('name').equals('Nobody').first()).toBeUndefined();
		});

		test('last returns undefined on empty result', () => {
			expect(db.users.where('name').equals('Nobody').last()).toBeUndefined();
		});

		test('count reflects the number of matched documents', () => {
			expect(db.users.where({ active: true }).count()).toBe(3);
			expect(db.users.where('active').equals(false).count()).toBe(1);
		});
	});

	/* ================================================================== */
	/*  modify / delete via query                                         */
	/* ================================================================== */

	describe('query .modify() / .delete()', () => {
		test('modify updates all matched documents', () => {
			db.users.where('active').equals(true).modify({ age: 99 });
			// Alice, Cara, Daniel were active
			expect(db.users.get(1)!.age).toBe(99);
			expect(db.users.get(3)!.age).toBe(99);
			expect(db.users.get(4)!.age).toBe(99);
			// Bob untouched
			expect(db.users.get(2)!.age).toBe(30);
		});

		test('modify with limit only modifies the limited set', () => {
			db.users.where('active').equals(true).limit(1).modify({ age: 77 });
			const updated = db.users.toArray().filter((u) => u.age === 77);
			expect(updated).toHaveLength(1);
		});

		test('delete removes all matched documents', () => {
			db.users.where('active').equals(false).delete();
			// Bob was inactive
			expect(db.users.get(2)).toBeUndefined();
			expect(db.users.count()).toBe(3);
		});
	});

	describe('optional nested field types', () => {
		test('supports where() and sortBy() on optional nested object paths', () => {
			type ProfileDoc = {
				id: number;
				profile?: {
					bio: string;
					tags: string[];
					meta?: {
						score: number;
					};
				};
			};

			const store = new Ramify().createStore({
				docs: defineCollection<ProfileDoc>()({
					primaryKey: 'id',
					indexes: ['profile.bio', 'profile.meta.score'],
					multiEntry: ['profile.tags'],
				}),
			});

			store.docs.bulkAdd([
				{ id: 1, profile: { bio: 'eng', tags: ['ts', 'db'], meta: { score: 20 } } },
				{ id: 2, profile: { bio: 'design', tags: ['ui'], meta: { score: 10 } } },
				{ id: 3 },
			]);

			expect(store.docs.where('profile.bio').equals('eng').first()?.id).toBe(1);
			expect(store.docs.where('profile.tags').allOf(['ts', 'db']).count()).toBe(1);
			expect(store.docs.where({ 'profile.bio': 'design' }).count()).toBe(1);
			expect(
				store.docs
					.sortBy('profile.meta.score')
					.toArray()
					.map((d) => d.id)
			).toEqual([2, 1, 3]);
		});
	});

	/* ================================================================== */
	/*  Range queries (.gt, .gte, .lt, .lte, .between, .startsWith)       */
	/* ================================================================== */

	describe('range queries', () => {
		test('gt, gte, lt, lte, and between work on numeric indexes and primary keys', () => {
			// Seeded ages: Cara(22), Alice(25), Bob(30), Daniel(40)
			expect(
				db.users
					.where('age')
					.gt(25)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Bob', 'Daniel']);
			expect(
				db.users
					.where('age')
					.gte(25)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Alice', 'Bob', 'Daniel']);
			expect(
				db.users
					.where('age')
					.lt(30)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Cara', 'Alice']);
			expect(
				db.users
					.where('age')
					.lte(30)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Cara', 'Alice', 'Bob']);

			expect(
				db.users
					.where('age')
					.between(25, 30)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Alice', 'Bob']);
			expect(
				db.users
					.where('age')
					.between(25, 25)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Alice']);
			expect(db.users.where('age').between(40, 20).toArray()).toEqual([]);

			// Primary key range
			expect(
				db.users
					.where('id')
					.between(2, 3)
					.toArray()
					.map((u) => u.id)
			).toEqual([2, 3]);
		});

		test('startsWith and string comparisons work in ascending and descending order', () => {
			type Named = { id: number; name: string; tags: string[] };
			const store = new Ramify().createStore({
				items: defineCollection<Named>()({
					primaryKey: 'id',
					indexes: ['name'],
					multiEntry: ['tags'],
				}),
			});
			store.items.bulkAdd([
				{ id: 1, name: 'Alice', tags: ['alpha', 'app'] },
				{ id: 2, name: 'Alicia', tags: ['app'] },
				{ id: 3, name: 'Bob', tags: ['beta'] },
				{ id: 4, name: 'Al', tags: ['art'] },
			]);

			expect(
				store.items
					.where('name')
					.startsWith('Al')
					.toArray()
					.map((i) => i.name)
			).toEqual(['Al', 'Alice', 'Alicia']);

			expect(
				store.items
					.where('name')
					.startsWith('Al')
					.sortBy('name')
					.reverse()
					.limit(2)
					.toArray()
					.map((i) => i.name)
			).toEqual(['Alicia', 'Alice']);

			// multiEntry deduplicates when multiple entries match prefix
			expect(
				store.items
					.where('tags')
					.startsWith('a')
					.toArray()
					.map((i) => i.id)
			).toEqual([1, 2, 4]);
		});

		test('works on Date indexes and skips null / undefined / NaN values', () => {
			type Event = { id: number; at: Date; rank?: number | null };
			const store = new Ramify().createStore({
				events: defineCollection<Event>()({
					primaryKey: 'id',
					indexes: ['at', 'rank'],
				}),
			});
			store.events.bulkAdd([
				{ id: 1, at: new Date('2026-01-01T00:00:00Z'), rank: 10 },
				{ id: 2, at: new Date('2026-02-01T00:00:00Z'), rank: null },
				{ id: 3, at: new Date('2026-03-01T00:00:00Z'), rank: 30 },
				{ id: 4, at: new Date('2026-04-01T00:00:00Z'), rank: undefined },
				{ id: 5, at: new Date('2026-05-01T00:00:00Z'), rank: 20 },
			]);

			expect(
				store.events
					.where('at')
					.between(new Date('2026-02-01T00:00:00Z'), new Date('2026-04-01T00:00:00Z'))
					.toArray()
					.map((e) => e.id)
			).toEqual([2, 3, 4]);

			expect(
				store.events
					.where('rank')
					.gt(5)
					.toArray()
					.map((e) => e.id)
			).toEqual([1, 5, 3]);
			expect(
				store.events
					.where('rank')
					.lt(25)
					.toArray()
					.map((e) => e.id)
			).toEqual([1, 5]);
			expect(store.events.where('rank').gt(NaN).toArray()).toEqual([]);
		});

		test('supports chaining filter, sortBy (different field), limit, offset, first, last, modify, delete', () => {
			// Active users with age >= 22: Cara(22), Alice(25), Daniel(40)
			expect(db.users.where('age').gte(22).first()?.name).toBe('Cara');
			expect(db.users.where('age').gte(22).last()?.name).toBe('Daniel');
			expect(db.users.where('age').lt(35).last()?.name).toBe('Bob');

			// Sort by a different field after range query
			expect(
				db.users
					.where('age')
					.gte(25)
					.sortBy('name')
					.reverse()
					.limit(2)
					.offset(1)
					.toArray()
					.map((u) => u.name)
			).toEqual(['Bob', 'Alice']);

			// Filter + modify
			db.users
				.where('age')
				.between(22, 35)
				.filter((u) => u.active)
				.modify({ active: false });
			expect(db.users.get(1)!.active).toBe(false);
			expect(db.users.get(3)!.active).toBe(false);
			expect(db.users.get(4)!.active).toBe(true);

			// Delete range
			db.users.where('age').lt(26).delete();
			expect(db.users.count()).toBe(2);
		});

		test('enforces type restrictions for range and startsWith operators', () => {
			const invalidRangeChecks = () => {
				// @ts-expect-error gt is not available on boolean fields
				db.users.where('active').gt(true);
				// @ts-expect-error startsWith is not available on numeric fields
				db.users.where('age').startsWith('2');
			};
			expect(typeof invalidRangeChecks).toBe('function');
		});
	});
});
