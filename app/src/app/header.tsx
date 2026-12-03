'use client';

import { Button } from '@/components/ui/button';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import * as React from 'react';

export default function Header() {
	const { theme, resolvedTheme } = useTheme();
	const [mounted, setMounted] = React.useState(false);

	React.useEffect(() => {
		setMounted(true);
	}, []);

	const currentTheme = theme === 'system' ? resolvedTheme : theme;
	const pathname = usePathname();
	const isDocs = pathname.startsWith('/docs');

	return (
		<header className="sticky top-0 z-50 border-b border-border/40 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
			<div className="flex h-16 items-center justify-between px-6">
				<Link
					href="/"
					className={cn(
						'flex items-center transition-opacity hover:opacity-80',
						isDocs && 'pl-8 lg:pl-0'
					)}
				>
					{mounted ? (
						<Image
							src={currentTheme === 'dark' ? '/logo-dark.svg' : '/logo.svg'}
							alt="Ramify"
							width={120}
							height={32}
						/>
					) : (
						<div className="w-[120px] h-8" /> // Spacer to prevent layout shift
					)}
				</Link>

				<nav className="flex items-center gap-4">
					<Link
						href="/docs/getting-started"
						className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
					>
						Docs
					</Link>
					<Button variant="ghost" size="icon" asChild>
						<a
							href="https://github.com/haroonwaves/ramifyjs"
							target="_blank"
							rel="noopener noreferrer"
							aria-label="GitHub repository"
						>
							<svg
								viewBox="0 0 24 24"
								className="h-[1.15rem] w-[1.15rem] fill-current"
								aria-hidden="true"
							>
								<path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
							</svg>
							<span className="sr-only">GitHub</span>
						</a>
					</Button>
				</nav>
			</div>
		</header>
	);
}
