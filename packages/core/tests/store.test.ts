import { Ramify, defineCollection } from '../dist/index.js';
import type { Schema, CollectionOperation } from '../dist/index.js';

describe('Ramify – Store lifecycle', () => {
	/* ================================================================== */
	/*  createStore                                                       */
	/* ================================================================== */

	describe('createStore()', () => {
		test('creates a store with multiple collections', () => {
			type User = { id: number; name: string };
			type Post = { id: string; title: string };

			const db = new Ramify().createStore({
				users: defineCollection<User>()({ primaryKey: 'id' }),
				posts: defineCollection<Post>()({ primaryKey: 'id' }),
			});

			expect(db.users).toBeDefined();
			expect(db.posts).toBeDefined();
		});

		test('collections are enumerable on the store', () => {
			type Item = { id: number };
			const db = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
			});

			const keys = Object.keys(db);
			expect(keys).toContain('items');
		});

		test('store only exposes collections and delete method, not createStore', () => {
			type Item = { id: number };
			const db = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
			});

			expect(db.items).toBeDefined();
			expect(typeof db.delete).toBe('function');
			expect((db as any).createStore).toBeUndefined();
		});

		test('collections are independent of each other', () => {
			type A = { id: number; val: string };
			type B = { id: number; val: string };

			const db = new Ramify().createStore({
				collA: defineCollection<A>()({ primaryKey: 'id' }),
				collB: defineCollection<B>()({ primaryKey: 'id' }),
			});

			db.collA.add({ id: 1, val: 'a' });
			db.collB.add({ id: 1, val: 'b' });

			expect(db.collA.count()).toBe(1);
			expect(db.collB.count()).toBe(1);
			expect(db.collA.get(1)!.val).toBe('a');
			expect(db.collB.get(1)!.val).toBe('b');

			db.collA.clear();
			expect(db.collA.count()).toBe(0);
			expect(db.collB.count()).toBe(1); // Unaffected
		});
	});

	/* ================================================================== */
	/*  delete                                                            */
	/* ================================================================== */

	describe('delete()', () => {
		test('delete() clears collection data across multiple collections', () => {
			type Item = { id: number; name: string };
			type Log = { id: number; msg: string };
			const db = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
				logs: defineCollection<Log>()({ primaryKey: 'id' }),
			});

			db.items.add({ id: 1, name: 'test' });
			db.logs.add({ id: 1, msg: 'hello' });
			expect(db.items.count()).toBe(1);
			expect(db.logs.count()).toBe(1);

			db.delete();

			expect(db.items.count()).toBe(0);
			expect(db.logs.count()).toBe(0);
		});

		test('delete() detaches observers so subsequent operations do not notify', () => {
			type Item = { id: number; name: string };
			const db = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
			});

			const events: CollectionOperation[] = [];
			db.items.subscribe((type: CollectionOperation) => {
				events.push(type);
			});

			db.delete();

			// Writing after delete should not notify detached observer
			db.items.add({ id: 1, name: 'post-delete' });
			expect(events).toHaveLength(0);
		});

		test('calling delete() multiple times is safe and idempotent', () => {
			type Item = { id: number };
			const db = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
			});

			db.items.add({ id: 1 });
			db.delete();
			expect(() => db.delete()).not.toThrow();
			expect(db.items.count()).toBe(0);
		});
	});

	/* ================================================================== */
	/*  Multiple independent stores                                       */
	/* ================================================================== */

	describe('independent stores', () => {
		test('two stores created from separate Ramify instances are fully isolated', () => {
			type Item = { id: number; value: string };

			const db1 = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
			});
			const db2 = new Ramify().createStore({
				items: defineCollection<Item>()({ primaryKey: 'id' }),
			});

			db1.items.add({ id: 1, value: 'store1' });
			db2.items.add({ id: 1, value: 'store2' });

			expect(db1.items.get(1)!.value).toBe('store1');
			expect(db2.items.get(1)!.value).toBe('store2');
		});
	});

	/* ================================================================== */
	/*  defineCollection schema inference                                 */
	/* ================================================================== */

	describe('defineCollection()', () => {
		test('infers collection document and primary key types without generic duplication', () => {
			type User = {
				id: string;
				name: string;
				age: number;
				roles: string[];
			};
			type Event = {
				eventId: number;
				at: Date;
			};

			const db = new Ramify().createStore({
				users: defineCollection<User>()({
					primaryKey: 'id',
					indexes: ['name', 'age'],
					multiEntry: ['roles'],
				}),
				events: defineCollection<Event>()({
					primaryKey: 'eventId',
					indexes: ['at'],
				}),
			});

			const pk: string = db.users.add({ id: 'u1', name: 'Alice', age: 25, roles: ['admin'] });
			expect(pk).toBe('u1');
			expect(db.users.where('age').gte(20).first()?.name).toBe('Alice');
			expect(db.users.where('roles').allOf(['admin']).count()).toBe(1);

			const eventPk: number = db.events.add({ eventId: 42, at: new Date('2026-06-01T00:00:00Z') });
			expect(eventPk).toBe(42);
			expect(db.events.get(42)?.at.getUTCFullYear()).toBe(2026);

			const typeChecks = () => {
				// @ts-expect-error inferred primaryKey for db.users is strictly string ('id'), not number
				const badPk: number = db.users.add({ id: 'u2', name: 'Bob', age: 30, roles: [] });
				void badPk;

				// @ts-expect-error unknown index field should be rejected by defineCollection<User>()
				defineCollection<User>()({ primaryKey: 'id', indexes: ['nonExistent'] });
			};
			expect(typeof typeChecks).toBe('function');
		});

		test('remains backwards-compatible with explicit createStore<SchemaMap> generic', () => {
			type Item = { id: number; label: string };
			const db = new Ramify().createStore<{ items: Schema<Item, 'id'> }>({
				items: { primaryKey: 'id', indexes: ['label'] },
			});

			const pk: number = db.items.add({ id: 1, label: 'legacy' });
			expect(pk).toBe(1);
			expect(db.items.where('label').equals('legacy').first()?.id).toBe(1);
		});
	});
});
