import { Book, Lightbulb, Rocket, Package } from 'lucide-react';

export interface DocItem {
	title: string;
	href: string;
	description?: string;
}

export interface DocSection {
	title: string;
	icon: React.ComponentType<{ className?: string }>;
	items: DocItem[];
}

export const docSections: DocSection[] = [
	{
		title: 'Introduction',
		icon: Rocket,
		items: [
			{
				title: 'Getting Started',
				href: '/docs/getting-started',
				description: 'Install Ramify JS, define your first store, and query synchronously.',
			},
		],
	},
	{
		title: 'Core Concepts',
		icon: Book,
		items: [
			{
				title: 'Store & Collections',
				href: '/docs/core/store-and-collections',
				description: 'Model typed schemas with defineCollection and isolated stores.',
			},
			{
				title: 'Indexes',
				href: '/docs/core/indexes',
				description: 'Speed up lookups with B+Tree, nested path, and multiEntry indexes.',
			},
			{
				title: 'Queries',
				href: '/docs/core/queries',
				description: 'Filter, sort, range-query, and paginate documents fluently.',
			},
			{
				title: 'Live Queries',
				href: '/docs/core/live-queries',
				description: 'Observe collection mutations and sync React components in real time.',
			},
		],
	},
	{
		title: 'Guides',
		icon: Lightbulb,
		items: [
			{
				title: 'CRUD Patterns',
				href: '/docs/guides/crud',
				description: 'Add, put, update, delete, and run batch mutations cleanly.',
			},
			{
				title: 'Pagination & Sorting',
				href: '/docs/guides/pagination-sorting',
				description: 'Build fast sorted slices using offset, limit, and B+Tree order.',
			},
			{
				title: 'Search',
				href: '/docs/guides/search',
				description: 'Implement prefix matching, tags filtering, and multi-field search.',
			},
			{
				title: 'Persistence',
				href: '/docs/guides/persistence',
				description: 'Wire custom storage adapters through collection change observers.',
			},
			{
				title: 'Performance',
				href: '/docs/guides/performance',
				description: 'Index strategy, batching patterns, and benchmark numbers.',
			},
		],
	},
	{
		title: 'API Reference',
		icon: Package,
		items: [
			{
				title: 'Store API',
				href: '/docs/api/store',
				description: 'Reference for Ramify, createStore, and defineCollection.',
			},
			{
				title: 'Collection API',
				href: '/docs/api/collection',
				description: 'Methods for CRUD, bulk writes, and observer subscriptions.',
			},
			{
				title: 'Query API',
				href: '/docs/api/query',
				description: 'Complete reference for where operators, sorting, and execution.',
			},
			{
				title: 'React Hooks',
				href: '/docs/api/react-hooks',
				description: 'Reference for useLiveQuery in @ramifyjs/react-hooks.',
			},
		],
	},
];

export const pageOrder: DocItem[] = docSections.flatMap((section) => section.items);
