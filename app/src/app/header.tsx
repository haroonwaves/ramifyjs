'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export default function Header() {
	const pathname = usePathname();
	const isDocs = pathname.startsWith('/docs');
	const [scrolled, setScrolled] = useState(false);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	}, [pathname]);

	const showBackdrop = isDocs || scrolled;

	return (
		<header
			className={cn(
				'sticky top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-200',
				showBackdrop
					? 'border-border/40 bg-background/95 backdrop-blur-md supports-backdrop-filter:bg-background/80'
					: 'border-transparent bg-transparent'
			)}
		>
			<div className={cn(!isDocs && 'px-6 lg:px-8')}>
				<div
					className={cn(
						'flex h-16 items-center justify-between',
						isDocs ? 'px-6' : 'mx-auto max-w-7xl'
					)}
				>
					<Link
						href="/"
						className={cn(
							'flex items-center gap-2 text-foreground transition-opacity hover:opacity-80',
							isDocs && 'pl-10 lg:pl-0'
						)}
						aria-label="Ramify JS Home"
					>
						<svg
							width="18"
							height="22"
							viewBox="0 0 18 22"
							fill="none"
							aria-hidden="true"
							className="shrink-0"
						>
							<rect x="1" y="4" width="3.2" height="14" rx="1.6" fill="currentColor" />
							<rect x="7.4" y="1" width="3.2" height="20" rx="1.6" fill="currentColor" />
							<rect x="13.8" y="6" width="3.2" height="10" rx="1.6" fill="currentColor" />
						</svg>
						<span className="text-lg font-bold tracking-tight">RAMIFY</span>
					</Link>

					<nav className="flex items-center gap-2 sm:gap-3">
						<Link
							href="/docs/getting-started"
							className={cn(
								'px-2 py-1 text-sm font-medium transition-colors hover:text-foreground',
								isDocs ? 'text-foreground' : 'text-muted-foreground'
							)}
						>
							Docs
						</Link>
						<div className="hidden sm:flex">
							<ThemeToggle />
						</div>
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
			</div>
		</header>
	);
}
