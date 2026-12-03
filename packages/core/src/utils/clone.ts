/**
 * Deeply clones values so stored documents share no mutable references with callers.
 * Uses fast direct paths for primitives, Date, RegExp, Array, and plain objects,
 * falling back to `structuredClone` for other built-in container types.
 */
export function cloneValue<T>(value: T, seen?: WeakMap<object, unknown>): T {
	if (value === null || typeof value !== 'object') {
		return value;
	}

	if (value instanceof Date) {
		return new Date(value.getTime()) as T;
	}

	if (value instanceof RegExp) {
		return new RegExp(value.source, value.flags) as T;
	}

	if (seen?.has(value)) {
		return seen.get(value) as T;
	}

	if (Array.isArray(value)) {
		const len = value.length;
		const arr = new Array(len);
		const nextSeen = seen ?? new WeakMap<object, unknown>();
		nextSeen.set(value, arr);
		for (let i = 0; i < len; i++) {
			arr[i] = cloneValue(value[i], nextSeen);
		}
		return arr as T;
	}

	const proto = Object.getPrototypeOf(value);
	if (proto === Object.prototype || proto === null) {
		const obj: Record<string, unknown> = proto === null ? Object.create(null) : {};
		const nextSeen = seen ?? new WeakMap<object, unknown>();
		nextSeen.set(value, obj);
		const keys = Object.keys(value);
		for (let i = 0; i < keys.length; i++) {
			const key = keys[i];
			obj[key] = cloneValue((value as Record<string, unknown>)[key], nextSeen);
		}
		return obj as T;
	}

	return structuredClone(value);
}
