import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
	Code2,
	Sparkles,
	ArrowRight,
	ExternalLink,
	Terminal,
	Timer,
	Activity,
	Search,
} from 'lucide-react';
import { ChipBackground } from '@/components/chip-background';
import { CodeExample } from '@/components/code-example';
import { InstallCommand } from '@/components/install-command';

export default function Home() {
	// Structured data for SEO
	const structuredData = {
		'@context': 'https://schema.org',
		'@type': 'SoftwareApplication',
		name: 'Ramify JS',
		applicationCategory: 'DeveloperApplication',
		operatingSystem: 'Cross-platform',
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'USD',
		},
		description:
			'Fast, zero-dependency in-memory database for TypeScript, React, Edge, and Node.js. Features B+Tree indexes, fluent range queries, lazy immutability, and synchronous live hooks.',
		url: 'https://ramifyjs.haroonwaves.com',
		softwareVersion: '1.0.3',
		programmingLanguage: 'TypeScript',
		keywords:
			'in-memory database, typescript database, reactive database, btree index, useLiveQuery, react live query, ramifyjs',
		author: {
			'@type': 'Organization',
			name: 'Haroon',
			url: 'https://github.com/haroonwaves',
		},
		codeRepository: 'https://github.com/haroonwaves/ramifyjs',
	};

	return (
		<div className="relative min-h-screen overflow-hidden">
			{/* Structured Data */}
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
			/>
			{/* Chip Branching Background */}
			<ChipBackground />

			{/* Subtle Monochrome Top Spotlight */}
			<div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
				<div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_45%_at_50%_-10%,rgba(0,0,0,0.04),transparent)] dark:bg-[radial-gradient(ellipse_75%_45%_at_50%_-10%,rgba(255,255,255,0.08),transparent)]" />
			</div>

			<main className="relative z-10">
				{/* Hero Section */}
				<section className="px-6 pt-16 pb-20 sm:pt-24 sm:pb-28 lg:px-8">
					<div className="mx-auto max-w-5xl">
						<div className="mb-8 flex justify-center">
							<div className="group relative inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/50 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur-sm transition-all hover:border-foreground/20 hover:bg-background/80">
								<Sparkles className="h-3.5 w-3.5 transition-transform group-hover:rotate-12" />
								<span className="bg-linear-to-r from-foreground to-foreground/60 bg-clip-text text-transparent">
									Built for Browser, Edge &amp; Node.js
								</span>
							</div>
						</div>

						<h1 className="mb-7 text-center text-4xl font-bold leading-[1.2] tracking-tight sm:text-5xl lg:text-6xl">
							<span className="inline-block pb-2 bg-linear-to-b from-foreground to-foreground/60 bg-clip-text text-transparent">
								Reactive In-Memory Database
								<br className="hidden sm:inline" /> for JavaScript &amp; TypeScript
							</span>
						</h1>

						<p className="mx-auto mb-11 max-w-2xl text-center text-base leading-relaxed text-muted-foreground sm:text-lg">
							Indexed B+Tree queries, lazy immutability, and synchronous React live hooks—without
							manual array filters or async IndexedDB overhead.
						</p>

						<div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
							<InstallCommand />
							<a
								href="https://stackblitz.com/edit/ramify-js-demo"
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-2 rounded-lg border border-border/70 bg-background/70 px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground sm:text-sm"
							>
								<span>Live Demo</span>
								<ExternalLink className="h-3.5 w-3.5" />
							</a>
						</div>

						{/* Stats */}
						<div className="mx-auto mt-16 grid max-w-4xl grid-cols-2 gap-6 border-t border-border/40 pt-8 sm:grid-cols-4 sm:gap-8">
							{[
								{ value: '0', label: 'Dependencies' },
								{ value: '<10 KB', label: 'Gzipped' },
								{ value: '100%', label: 'TypeScript' },
								{ value: 'O(log N)', label: 'B+Tree Indexed' },
							].map((stat) => (
								<div key={stat.label} className="text-center">
									<div className="text-lg font-semibold tracking-tight sm:text-xl">
										{stat.value}
									</div>
									<div className="mt-1 text-xs text-muted-foreground">{stat.label}</div>
								</div>
							))}
						</div>
					</div>
				</section>

				{/* Features Grid */}
				<section className="px-6 py-24 lg:px-8">
					<div className="mx-auto max-w-7xl">
						<div className="mb-20 text-center">
							<h2 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">Why Ramify JS?</h2>
							<p className="mx-auto max-w-2xl text-lg text-muted-foreground">
								Designed for fast filtering, sorting, and live queries in in-process JavaScript
								runtimes.
							</p>
						</div>

						<div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
							{[
								{
									icon: Timer,
									title: 'Synchronous Execution',
									description:
										'Sub-millisecond reads with zero async/await, event loop hops, or IndexedDB IPC overhead.',
								},
								{
									icon: Activity,
									title: 'Live React Queries',
									description:
										'Subscribe via useSyncExternalStore with standard React dependency arrays—StrictMode and SSR safe.',
								},
								{
									icon: Code2,
									title: 'Type-Safe Schemas',
									description:
										'Define stores with defineCollection for full autocomplete and inference—including nested object paths.',
								},
								{
									icon: Sparkles,
									title: 'B+Tree Range & Prefix Queries',
									description:
										'Fluent where(), between(), startsWith(), filter(), and fast sorted pagination with sortBy().',
								},
								{
									icon: Search,
									title: 'Indexed & Lazy-Immutable',
									description:
										'Index scalar fields, Dates, nested paths, and arrays (multiEntry) while lazy-clone proxies protect stored data.',
								},
								{
									icon: Terminal,
									title: 'Zero Dependencies',
									description:
										'Pure TypeScript with no external runtime dependencies—runs identically in browsers, edge workers, and Node.js.',
								},
							].map((feature, index) => (
								<div
									key={index}
									className="group relative overflow-hidden rounded-2xl border border-border/60 bg-background/50 p-8 transition-[border-color,background-color,box-shadow] duration-200 hover:border-foreground/20 hover:bg-background/80 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_30px_rgba(255,255,255,0.06)]"
								>
									<div
										aria-hidden="true"
										className="pointer-events-none absolute right-0 top-0 h-32 w-32 translate-x-8 -translate-y-8 rounded-full bg-foreground/5 blur-2xl transition-colors duration-200 group-hover:bg-foreground/10"
									/>
									<div className="relative">
										<div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-border/60 bg-background shadow-sm transition-[transform,border-color,box-shadow] duration-200 group-hover:scale-110 group-hover:border-foreground/30 group-hover:shadow-md">
											<feature.icon className="h-6 w-6 transition-transform duration-200 group-hover:rotate-6" />
										</div>
										<h3 className="mb-3 text-xl font-semibold">{feature.title}</h3>
										<p className="leading-relaxed text-muted-foreground">{feature.description}</p>
									</div>
								</div>
							))}
						</div>
					</div>
				</section>

				{/* Global Identity Section */}
				<section className="px-6 py-16 lg:px-8">
					<div className="mx-auto max-w-7xl">
						<div className="mb-12 text-center">
							<h2 className="mb-3 text-3xl font-bold tracking-tight sm:text-4xl">
								Run Anywhere JS Runs
							</h2>
							<p className="mx-auto max-w-2xl text-base text-muted-foreground sm:text-lg">
								A unified in-memory data engine across JavaScript runtimes
							</p>
						</div>

						<div className="grid gap-6 md:grid-cols-3">
							<div className="group relative overflow-hidden rounded-2xl border border-blue-500/20 bg-linear-to-br from-blue-500/5 to-background/50 p-8 transition-[border-color,box-shadow] duration-200 hover:border-blue-500/30 hover:shadow-[0_8px_30px_rgba(59,130,246,0.1)]">
								<div
									aria-hidden="true"
									className="pointer-events-none absolute right-0 top-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full bg-blue-500/10 blur-2xl transition-colors duration-200 group-hover:bg-blue-500/20"
								/>
								<div className="relative">
									<div className="mb-4 inline-flex items-center justify-center rounded-lg bg-blue-500/10 px-3 py-1 text-sm font-semibold text-blue-600 dark:text-blue-400">
										Browser
									</div>
									<h3 className="mb-3 text-xl font-semibold">Reactive Client Apps</h3>
									<p className="leading-relaxed text-muted-foreground">
										The primary engine for fast UIs. Use live queries to keep your views in sync
										with local data automatically.
									</p>
								</div>
							</div>

							<div className="group relative overflow-hidden rounded-2xl border border-purple-500/20 bg-linear-to-br from-purple-500/5 to-background/50 p-8 transition-[border-color,box-shadow] duration-200 hover:border-purple-500/30 hover:shadow-[0_8px_30px_rgba(168,85,247,0.1)]">
								<div
									aria-hidden="true"
									className="pointer-events-none absolute right-0 top-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full bg-purple-500/10 blur-2xl transition-colors duration-200 group-hover:bg-purple-500/20"
								/>
								<div className="relative">
									<div className="mb-4 inline-flex items-center justify-center rounded-lg bg-purple-500/10 px-3 py-1 text-sm font-semibold text-purple-600 dark:text-purple-400">
										Edge
									</div>
									<h3 className="mb-3 text-xl font-semibold">Request-Scoped Cache</h3>
									<p className="leading-relaxed text-muted-foreground">
										Fast lookups for Cloudflare Workers or Vercel Edge. Filter and sort upstream API
										data with zero latency.
									</p>
								</div>
							</div>

							<div className="group relative overflow-hidden rounded-2xl border border-orange-500/20 bg-linear-to-br from-orange-500/5 to-background/50 p-8 transition-[border-color,box-shadow] duration-200 hover:border-orange-500/30 hover:shadow-[0_8px_30px_rgba(249,115,22,0.1)]">
								<div
									aria-hidden="true"
									className="pointer-events-none absolute right-0 top-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full bg-orange-500/10 blur-2xl transition-colors duration-200 group-hover:bg-orange-500/20"
								/>
								<div className="relative">
									<div className="mb-4 inline-flex items-center justify-center rounded-lg bg-orange-500/10 px-3 py-1 text-sm font-semibold text-orange-600 dark:text-orange-400">
										Node.js
									</div>
									<h3 className="mb-3 text-xl font-semibold">In-Process Services</h3>
									<p className="leading-relaxed text-muted-foreground">
										Perfect for hot data management, background jobs, or complex data
										transformations in long-running processes.
									</p>
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* Comparison Table Section */}
				<section className="px-6 py-24 lg:px-8">
					<div className="mx-auto max-w-7xl">
						<div className="mb-12 text-center">
							<h2 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
								How Ramify JS Compares
							</h2>
							<p className="text-lg text-muted-foreground">
								Database-grade indexing and queries with in-memory synchronous speed
							</p>
						</div>

						<div className="overflow-hidden rounded-2xl border border-border/60 bg-background/85">
							<div className="overflow-x-auto">
								<table className="w-full">
									<thead>
										<tr className="border-b border-border/60">
											<th className="px-6 py-4 text-left text-sm font-semibold">Capability</th>
											<th className="px-6 py-4 text-left text-sm font-semibold">
												Plain Arrays / Maps
											</th>
											<th className="px-6 py-4 text-left text-sm font-semibold">
												IndexedDB / Dexie
											</th>
											<th className="px-6 py-4 text-left text-sm font-semibold">Ramify JS</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border/40">
										<tr className="transition-colors">
											<td className="px-6 py-4 font-medium">Execution</td>
											<td className="px-6 py-4 text-muted-foreground">Synchronous (O(N) scans)</td>
											<td className="px-6 py-4 text-muted-foreground">Async (IPC overhead)</td>
											<td className="px-6 py-4 font-medium text-foreground">
												Synchronous (O(log N) / O(K))
											</td>
										</tr>
										<tr className="transition-colors">
											<td className="px-6 py-4 font-medium">Indexes &amp; Ranges</td>
											<td className="px-6 py-4 text-muted-foreground">Manual bookkeeping</td>
											<td className="px-6 py-4 text-muted-foreground">Indexed (async)</td>
											<td className="px-6 py-4 font-medium text-foreground">
												B+Tree, nested &amp; multiEntry
											</td>
										</tr>
										<tr className="transition-colors">
											<td className="px-6 py-4 font-medium">Reactivity</td>
											<td className="px-6 py-4 text-muted-foreground">Manual wiring</td>
											<td className="px-6 py-4 text-muted-foreground">Observable (async)</td>
											<td className="px-6 py-4 font-medium text-foreground">
												Observers &amp; useLiveQuery
											</td>
										</tr>
										<tr className="transition-colors">
											<td className="px-6 py-4 font-medium">Immutability</td>
											<td className="px-6 py-4 text-muted-foreground">Shared mutable refs</td>
											<td className="px-6 py-4 text-muted-foreground">Structured clone</td>
											<td className="px-6 py-4 font-medium text-foreground">
												Lazy-clone proxies on read
											</td>
										</tr>
										<tr className="transition-colors">
											<td className="px-6 py-4 font-medium">Persistence</td>
											<td className="px-6 py-4 text-muted-foreground">In-memory</td>
											<td className="px-6 py-4 text-muted-foreground">Built-in disk storage</td>
											<td className="px-6 py-4 font-medium text-foreground">
												In-memory + pluggable via events
											</td>
										</tr>
									</tbody>
								</table>
							</div>
						</div>
					</div>
				</section>

				{/* Code Example Section */}
				<section className="px-6 py-24 lg:px-8">
					<div className="mx-auto max-w-5xl">
						<div className="mb-12 text-center">
							<h2 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">Quick Example</h2>
							<p className="text-lg text-muted-foreground">
								Get started in seconds with our intuitive API
							</p>
						</div>

						<CodeExample />
					</div>
				</section>

				{/* CTA Section */}
				<section className="px-6 pt-16 pb-24 lg:px-8">
					<div className="mx-auto max-w-5xl">
						<div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/85 p-10 text-center sm:p-14">
							<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_50%_at_50%_0%,rgba(0,0,0,0.03),transparent)] dark:bg-[radial-gradient(ellipse_65%_50%_at_50%_0%,rgba(255,255,255,0.07),transparent)]" />
							<div className="relative mx-auto max-w-2xl">
								<h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
									Ready to build with Ramify JS?
								</h2>
								<p className="mb-8 text-base leading-relaxed text-muted-foreground sm:text-lg">
									Define typed collections in seconds, run synchronous B+Tree range queries, and
									keep React UIs in sync with <code className="text-foreground">useLiveQuery</code>.
								</p>
								<div className="flex flex-wrap items-center justify-center gap-3">
									<Link href="/docs/getting-started">
										<Button
											size="lg"
											className="group h-11 cursor-pointer gap-2 bg-foreground px-6 text-sm font-medium text-background transition-all hover:opacity-90 sm:text-base"
										>
											Read the Guide
											<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
										</Button>
									</Link>
									<Link href="/docs">
										<Button
											size="lg"
											variant="outline"
											className="h-11 cursor-pointer border-border bg-background/60 px-6 text-sm font-medium transition-colors hover:border-foreground/40 hover:bg-background sm:text-base"
										>
											Browse Docs
										</Button>
									</Link>
								</div>
								<div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground sm:text-sm">
									<Link href="/docs/api/store" className="transition-colors hover:text-foreground">
										Store API
									</Link>
									<Link href="/docs/api/query" className="transition-colors hover:text-foreground">
										Query API
									</Link>
									<Link
										href="/docs/api/react-hooks"
										className="transition-colors hover:text-foreground"
									>
										React Hooks
									</Link>
									<a
										href="https://github.com/haroonwaves/ramifyjs"
										target="_blank"
										rel="noopener noreferrer"
										className="transition-colors hover:text-foreground"
									>
										GitHub
									</a>
								</div>
							</div>
						</div>
					</div>
				</section>
			</main>
		</div>
	);
}
