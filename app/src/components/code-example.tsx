'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

type TokenKind = 'plain' | 'kw' | 'str' | 'type' | 'fn' | 'num' | 'comment' | 'prop';
type Token = readonly [text: string, kind?: TokenKind];

const TOKEN_CLASSES: Record<TokenKind, string> = {
	plain: 'text-foreground/90',
	kw: 'text-purple-600 dark:text-purple-400',
	str: 'text-emerald-600 dark:text-emerald-400',
	type: 'text-amber-600 dark:text-amber-300',
	fn: 'text-blue-600 dark:text-blue-400',
	num: 'text-orange-600 dark:text-orange-400',
	comment: 'italic text-muted-foreground',
	prop: 'text-sky-700 dark:text-sky-300',
};

const CODE_LINES: ReadonlyArray<ReadonlyArray<Token>> = [
	[
		['import', 'kw'],
		[' { '],
		['Ramify', 'type'],
		[', '],
		['defineCollection', 'fn'],
		[' } '],
		['from', 'kw'],
		[' '],
		["'@ramifyjs/core'", 'str'],
		[';'],
	],
	[
		['import', 'kw'],
		[' { '],
		['useLiveQuery', 'fn'],
		[' } '],
		['from', 'kw'],
		[' '],
		["'@ramifyjs/react-hooks'", 'str'],
		[';'],
	],
	[],
	[['// Define your schema', 'comment']],
	[['type', 'kw'], [' '], ['User', 'type'], [' = {']],
	[['  '], ['id', 'prop'], [': '], ['string', 'type'], [';']],
	[['  '], ['name', 'prop'], [': '], ['string', 'type'], [';']],
	[['  '], ['email', 'prop'], [': '], ['string', 'type'], [';']],
	[['  '], ['age', 'prop'], [': '], ['number', 'type'], [';']],
	[['  '], ['tags', 'prop'], [': '], ['string', 'type'], ['[];']],
	[['};']],
	[],
	[['// Create a store', 'comment']],
	[
		['const', 'kw'],
		[' db = '],
		['new', 'kw'],
		[' '],
		['Ramify', 'type'],
		['().'],
		['createStore', 'fn'],
		['({'],
	],
	[
		['  '],
		['users', 'prop'],
		[': '],
		['defineCollection', 'fn'],
		['<'],
		['User', 'type'],
		['>()({'],
	],
	[['    '], ['primaryKey', 'prop'], [': '], ["'id'", 'str'], [',']],
	[['    '], ['indexes', 'prop'], [': ['], ["'email'", 'str'], [', '], ["'age'", 'str'], ['],']],
	[['    '], ['multiEntry', 'prop'], [': ['], ["'tags'", 'str'], ['],']],
	[['  }),']],
	[['});']],
	[],
	[['// Add data', 'comment']],
	[['db.users.'], ['add', 'fn'], ['({']],
	[['  '], ['id', 'prop'], [': '], ["'1'", 'str'], [',']],
	[['  '], ['name', 'prop'], [': '], ["'Alice'", 'str'], [',']],
	[['  '], ['email', 'prop'], [': '], ["'alice@example.com'", 'str'], [',']],
	[['  '], ['age', 'prop'], [': '], ['28', 'num'], [',']],
	[['  '], ['tags', 'prop'], [': ['], ["'admin'", 'str'], ['],']],
	[['});']],
	[],
	[['// Query with live updates', 'comment']],
	[['function', 'kw'], [' '], ['UserList', 'fn'], ['() {']],
	[['  '], ['const', 'kw'], [' users = '], ['useLiveQuery', 'fn'], ['(']],
	[['    () =>']],
	[['      db.users']],
	[['        .'], ['where', 'fn'], ['('], ["'age'", 'str'], [')']],
	[['        .'], ['gte', 'fn'], ['('], ['18', 'num'], [')']],
	[['        .'], ['sortBy', 'fn'], ['('], ["'name'", 'str'], [')']],
	[['        .'], ['reverse', 'fn'], ['()']],
	[['        .'], ['limit', 'fn'], ['('], ['10', 'num'], [')']],
	[['        .'], ['toArray', 'fn'], ['(),']],
	[['    [db.users]']],
	[['  );']],
	[],
	[
		['  '],
		['return', 'kw'],
		[' <'],
		['div', 'type'],
		['>{users.'],
		['map', 'fn'],
		['((u) => u.name).'],
		['join', 'fn'],
		['('],
		["', '", 'str'],
		[')}</'],
		['div', 'type'],
		['>;'],
	],
	[['}']],
];

const RAW_CODE = CODE_LINES.map((line) => line.map(([text]) => text).join('')).join('\n');

/**
 * Crisp, responsive code preview window replacing static demo screenshots.
 */
export function CodeExample() {
	const [copied, setCopied] = useState(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (timerRef.current) clearTimeout(timerRef.current);
		};
	}, []);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(RAW_CODE);
			setCopied(true);
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = setTimeout(() => setCopied(false), 2000);
		} catch {
			// Clipboard API may be unavailable in restricted contexts.
		}
	};

	return (
		<div className="overflow-hidden rounded-xl border border-border/70 bg-card/80 shadow-sm backdrop-blur-sm">
			<div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-4 py-3">
				<div className="flex items-center gap-2" aria-hidden="true">
					<span className="h-3 w-3 rounded-full bg-[#ff5f56]" />
					<span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
					<span className="h-3 w-3 rounded-full bg-[#27c93f]" />
				</div>
				<span className="font-mono text-xs text-muted-foreground">example.tsx</span>
				<button
					type="button"
					onClick={() => void handleCopy()}
					aria-label="Copy example code"
					className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border/60 bg-background/70 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
				>
					{copied ? (
						<>
							<Check className="h-3.5 w-3.5 text-emerald-500" />
							Copied
						</>
					) : (
						<>
							<Copy className="h-3.5 w-3.5" />
							Copy
						</>
					)}
				</button>
			</div>

			<pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed sm:p-7 sm:text-sm">
				<code>
					{CODE_LINES.map((line, lineIdx) => (
						<span key={lineIdx} className="block">
							{line.length === 0
								? '\u00A0'
								: line.map(([text, kind = 'plain'], tokenIdx) => (
										<span key={tokenIdx} className={TOKEN_CLASSES[kind]}>
											{text}
										</span>
									))}
						</span>
					))}
				</code>
			</pre>
		</div>
	);
}
