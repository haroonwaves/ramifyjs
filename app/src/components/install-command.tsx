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
			className="group inline-flex cursor-pointer items-center gap-3 rounded-xl border border-border/70 bg-muted/40 px-5 py-3 font-mono text-sm text-foreground/90 transition-colors hover:border-foreground/30 hover:bg-muted/70 sm:text-base"
		>
			<span className="text-muted-foreground select-none">$</span>
			<span>{COMMAND}</span>
			<span className="text-muted-foreground transition-colors group-hover:text-foreground">
				{copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
			</span>
		</button>
	);
}
