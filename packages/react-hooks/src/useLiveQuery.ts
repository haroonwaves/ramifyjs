import { useCallback, useRef, useSyncExternalStore } from 'react';

export type Subscribable = {
	subscribe: (cb: () => void | Promise<void>) => () => void;
};

type CachedSnapshot<T> = {
	version: number;
	deps: readonly unknown[];
	value: T;
};

function areDepsEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (!Object.is(a[i], b[i])) return false;
	}
	return true;
}

export function useLiveQuery<T>(
	callback: () => T,
	dependencies: { collections: readonly Subscribable[]; others: readonly unknown[] }
): T {
	const callbackRef = useRef(callback);
	callbackRef.current = callback;

	const collectionsRef = useRef(dependencies.collections);
	if (!areDepsEqual(collectionsRef.current, dependencies.collections)) {
		collectionsRef.current = dependencies.collections;
	}
	const stableCollections = collectionsRef.current;

	const versionRef = useRef(0);
	const cacheRef = useRef<CachedSnapshot<T> | null>(null);
	const deps = [...stableCollections, ...dependencies.others];

	const subscribe = useCallback(
		(onStoreChange: () => void) => {
			const handleChange = () => {
				versionRef.current += 1;
				onStoreChange();
			};

			const unsubscribes = stableCollections.map((collection) =>
				collection.subscribe(handleChange)
			);

			return () => {
				for (const unsubscribe of unsubscribes) unsubscribe();
			};
		},
		[stableCollections]
	);

	const getSnapshot = (): T => {
		const cached = cacheRef.current;
		if (cached && cached.version === versionRef.current && areDepsEqual(cached.deps, deps)) {
			return cached.value;
		}
		const value = callbackRef.current();
		cacheRef.current = { version: versionRef.current, deps, value };
		return value;
	};

	return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
