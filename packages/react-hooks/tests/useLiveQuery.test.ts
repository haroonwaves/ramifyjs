import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, render, renderHook } from '@testing-library/react';
import { Ramify, type Schema } from '../../core/dist/index.js';
import { useLiveQuery } from '../src/useLiveQuery';

type User = {
	id: number;
	name: string;
	age: number;
	active: boolean;
};

type Post = {
	id: string;
	userId: number;
	title: string;
};

function createTestStore() {
	return new Ramify().createStore<{
		users: Schema<User, 'id'>;
		posts: Schema<Post, 'id'>;
	}>({
		users: { primaryKey: 'id', indexes: ['name', 'age', 'active'] },
		posts: { primaryKey: 'id', indexes: ['userId'] },
	});
}

describe('useLiveQuery', () => {
	test('renders synchronously on mount without double-render or extra callback runs', () => {
		const db = createTestStore();
		db.users.add({ id: 1, name: 'Alice', age: 25, active: true });

		let renderCount = 0;
		let queryCalls = 0;

		const { result, rerender } = renderHook(
			({ unrelated }: { unrelated: number }) => {
				renderCount++;
				void unrelated;
				return useLiveQuery(
					() => {
						queryCalls++;
						return db.users.sortBy('age').toArray();
					},
					{ collections: [db.users], others: [] }
				);
			},
			{ initialProps: { unrelated: 1 } }
		);

		expect(result.current.map((u) => u.name)).toEqual(['Alice']);
		expect(renderCount).toBe(1);
		expect(queryCalls).toBe(1);

		// Unrelated re-render keeps cached snapshot without re-running callback
		rerender({ unrelated: 2 });
		expect(queryCalls).toBe(1);
		expect(result.current.map((u) => u.name)).toEqual(['Alice']);
	});

	test('reactively updates across add, update, delete, bulk, and clear operations', () => {
		const db = createTestStore();
		db.users.add({ id: 1, name: 'Alice', age: 30, active: true });

		const { result } = renderHook(() =>
			useLiveQuery(() => db.users.sortBy('age').toArray(), {
				collections: [db.users],
				others: [],
			})
		);

		expect(result.current.map((u) => u.name)).toEqual(['Alice']);

		act(() => {
			db.users.add({ id: 2, name: 'Bob', age: 20, active: true });
		});
		expect(result.current.map((u) => u.name)).toEqual(['Bob', 'Alice']);

		act(() => {
			db.users.update(2, { name: 'Bobby' });
		});
		expect(result.current.map((u) => u.name)).toEqual(['Bobby', 'Alice']);

		act(() => {
			db.users.bulkAdd([
				{ id: 3, name: 'Cara', age: 25, active: false },
				{ id: 4, name: 'Daniel', age: 40, active: true },
			]);
		});
		expect(result.current.map((u) => u.name)).toEqual(['Bobby', 'Cara', 'Alice', 'Daniel']);

		act(() => {
			db.users.where('active').equals(false).delete();
		});
		expect(result.current.map((u) => u.name)).toEqual(['Bobby', 'Alice', 'Daniel']);

		act(() => {
			db.users.clear();
		});
		expect(result.current).toEqual([]);
	});

	test('does not re-subscribe when inline collections arrays contain identical collections', () => {
		const db = createTestStore();
		const origSubscribe = db.users.subscribe.bind(db.users);
		let unsubscribeCount = 0;
		const subscribeSpy = jest.spyOn(db.users, 'subscribe').mockImplementation((cb) => {
			const unsub = origSubscribe(cb);
			return () => {
				unsubscribeCount++;
				unsub();
			};
		});

		const { rerender, unmount } = renderHook(
			({ label }: { label: string }) => {
				void label;
				return useLiveQuery(() => db.users.count(), {
					collections: [db.users],
					others: [],
				});
			},
			{ initialProps: { label: 'a' } }
		);

		expect(subscribeSpy).toHaveBeenCalledTimes(1);
		expect(unsubscribeCount).toBe(0);

		rerender({ label: 'b' });
		rerender({ label: 'c' });

		expect(subscribeSpy).toHaveBeenCalledTimes(1);
		expect(unsubscribeCount).toBe(0);

		unmount();
		expect(unsubscribeCount).toBe(1);
	});

	test('caches undefined and null snapshots across unrelated re-renders', () => {
		const db = createTestStore();
		let calls = 0;

		const { result, rerender } = renderHook(
			({ tick }: { tick: number }) => {
				void tick;
				return useLiveQuery(
					() => {
						calls++;
						return db.users.get(99) ?? null;
					},
					{ collections: [db.users], others: [] }
				);
			},
			{ initialProps: { tick: 1 } }
		);

		expect(result.current).toBeNull();
		expect(calls).toBe(1);

		rerender({ tick: 2 });
		rerender({ tick: 3 });
		expect(calls).toBe(1);

		act(() => {
			db.users.add({ id: 99, name: 'Zara', age: 28, active: true });
		});
		expect(result.current?.name).toBe('Zara');
		expect(calls).toBe(2);
	});

	test('recomputes when `others` dependencies or multiple collections change', () => {
		const db = createTestStore();
		db.users.bulkAdd([
			{ id: 1, name: 'Alice', age: 25, active: true },
			{ id: 2, name: 'Bob', age: 30, active: true },
		]);
		db.posts.bulkAdd([
			{ id: 'p1', userId: 1, title: 'First' },
			{ id: 'p2', userId: 2, title: 'Second' },
		]);

		const { result, rerender } = renderHook(
			({ userId }: { userId: number }) =>
				useLiveQuery(
					() => ({
						user: db.users.get(userId),
						posts: db.posts.where('userId').equals(userId).toArray(),
					}),
					{ collections: [db.users, db.posts], others: [userId] }
				),
			{ initialProps: { userId: 1 } }
		);

		expect(result.current.user?.name).toBe('Alice');
		expect(result.current.posts.map((p) => p.title)).toEqual(['First']);

		act(() => {
			db.posts.add({ id: 'p3', userId: 1, title: 'Ramify' });
		});
		expect(result.current.posts.map((p) => p.title)).toEqual(['First', 'Ramify']);

		act(() => {
			db.users.update(1, { name: 'Alicia' });
		});
		expect(result.current.user?.name).toBe('Alicia');

		rerender({ userId: 2 });
		expect(result.current.user?.name).toBe('Bob');
		expect(result.current.posts.map((p) => p.title)).toEqual(['Second']);
	});

	test('re-subscribes when collection instances change and unsubscribes cleanly on unmount', () => {
		const storeA = createTestStore();
		const storeB = createTestStore();
		storeA.users.add({ id: 1, name: 'FromA', age: 20, active: true });
		storeB.users.add({ id: 1, name: 'FromB', age: 21, active: true });

		let activeCalls = 0;
		const { result, rerender, unmount } = renderHook(
			({ collection }: { collection: typeof storeA.users }) =>
				useLiveQuery(
					() => {
						activeCalls++;
						return collection.toArray().map((u) => u.name);
					},
					{ collections: [collection], others: [] }
				),
			{ initialProps: { collection: storeA.users } }
		);

		expect(result.current).toEqual(['FromA']);

		rerender({ collection: storeB.users });
		expect(result.current).toEqual(['FromB']);

		// Old store mutations no longer trigger updates for this hook
		const callsBeforeOldMut = activeCalls;
		act(() => {
			storeA.users.add({ id: 2, name: 'Ignored', age: 22, active: true });
		});
		expect(activeCalls).toBe(callsBeforeOldMut);

		// New store mutations do trigger updates
		act(() => {
			storeB.users.add({ id: 2, name: 'Included', age: 23, active: true });
		});
		expect(result.current).toEqual(['FromB', 'Included']);

		unmount();
		const callsAfterUnmount = activeCalls;
		act(() => {
			storeB.users.add({ id: 3, name: 'AfterUnmount', age: 24, active: true });
		});
		expect(activeCalls).toBe(callsAfterUnmount);
	});

	test('works under React.StrictMode and SSR renderToString', () => {
		const db = createTestStore();
		db.users.add({ id: 1, name: 'Alice', age: 25, active: true });

		function StrictList() {
			const names = useLiveQuery(() => db.users.toArray().map((u) => u.name), {
				collections: [db.users],
				others: [],
			});
			return React.createElement('div', null, names.join(','));
		}

		const { container } = render(
			React.createElement(React.StrictMode, null, React.createElement(StrictList))
		);

		expect(container.textContent).toBe('Alice');

		act(() => {
			db.users.add({ id: 2, name: 'Bob', age: 26, active: true });
		});
		expect(container.textContent).toBe('Alice,Bob');

		function SsrComponent() {
			const count = useLiveQuery(() => db.users.count(), {
				collections: [db.users],
				others: [],
			});
			return React.createElement('span', null, String(count));
		}

		expect(renderToString(React.createElement(SsrComponent))).toBe('<span>2</span>');
	});
});
