'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

const COMMAND = 'npm i @ramifyjs/core';

/**
 * Click-to-copy install command chip for the hero section.
 */
export function InstallCommand() {
	const [copied, setCopied] = useState(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (timerRef.current) clearTimeout(timerRef.current);
		};
	}, []);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(COMMAND);
			setCopied(true);
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = setTimeout(() => setCopied(false), 2000);
		} catch {
			// Clipboard API may be unavailable in restricted contexts.
		}
	};

	return (
		<button
			type="button"
			onClick={() => void handleCopy()}
			aria-label="Copy install command"
			className="group inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/70 bg-muted/40 px-3.5 py-2 font-mono text-xs text-foreground/90 transition-colors hover:border-foreground/30 hover:bg-muted/70 sm:text-sm"
		>
			<span className="text-muted-foreground select-none">$</span>
			<span>{COMMAND}</span>
			<span className="text-muted-foreground transition-colors group-hover:text-foreground">
				{copied ? (
					<Check className="h-3.5 w-3.5 text-emerald-500" />
				) : (
					<Copy className="h-3.5 w-3.5" />
				)}
			</span>
		</button>
	);
}
