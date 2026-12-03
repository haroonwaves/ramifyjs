import { useCallback, useRef, useSyncExternalStore } from 'react';

export type Subscribable = {
	subscribe: (cb: () => void | Promise<void>) => () => void;
};

type CachedSnapshot<T> = {
	version: number;
	deps: readonly unknown[];
	value: T;
};

function isSubscribable(value: unknown): value is Subscribable {
	return (
		value !== null &&
		(typeof value === 'object' || typeof value === 'function') &&
		typeof (value as Subscribable).subscribe === 'function'
	);
}

function areDepsEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (!Object.is(a[i], b[i])) return false;
	}
	return true;
}

/**
 * Extracts unique subscribable collections from a flat dependency array.
 */
function extractCollections(deps: readonly unknown[]): Subscribable[] {
	const collections: Subscribable[] = [];

	for (const dep of deps) {
		if (isSubscribable(dep) && !collections.includes(dep)) {
			collections.push(dep);
		}
	}

	return collections;
}

export function useLiveQuery<T>(callback: () => T, deps: readonly unknown[]): T {
	const callbackRef = useRef(callback);
	callbackRef.current = callback;

	const nextCollections = extractCollections(deps);

	const collectionsRef = useRef<readonly Subscribable[]>(nextCollections);
	if (!areDepsEqual(collectionsRef.current, nextCollections)) {
		collectionsRef.current = nextCollections;
	}
	const stableCollections = collectionsRef.current;

	const versionRef = useRef(0);
	const cacheRef = useRef<CachedSnapshot<T> | null>(null);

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
		cacheRef.current = { version: versionRef.current, deps: [...deps], value };
		return value;
	};

	return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
