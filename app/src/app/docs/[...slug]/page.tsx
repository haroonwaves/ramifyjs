import { getContent } from '@haroonwaves/blog-kit-core';
import { ContentRenderer } from '@haroonwaves/blog-kit-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsNavigation } from '@/components/docs-navigation';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';

// Recursively find all markdown files in a directory
function getAllMarkdownFiles(dir: string, baseDir: string = dir): string[] {
	const files: string[] = [];
	const items = readdirSync(dir);

	for (const item of items) {
		const fullPath = join(dir, item);
		const stat = statSync(fullPath);

		if (stat.isDirectory()) {
			// Recursively scan subdirectories
			files.push(...getAllMarkdownFiles(fullPath, baseDir));
		} else if (item.endsWith('.md')) {
			// Convert absolute path to relative slug
			// e.g., "/path/to/content/docs/core/indexes.md" -> "core/indexes"
			const relativePath = fullPath.substring(baseDir.length + 1);
			const slug = relativePath.replace(/\.md$/, '');
			files.push(slug);
		}
	}

	return files;
}

export function generateStaticParams() {
	const contentDir = join(process.cwd(), 'content/docs');
	const allSlugs = getAllMarkdownFiles(contentDir);

	return allSlugs.map((slug) => {
		// Convert slug to array for catch-all route
		// e.g., "core/store-and-collections" -> ["core", "store-and-collections"]
		const slugParts = slug.split('/');
		return { slug: slugParts };
	});
}

const BASE_URL = 'https://ramifyjs.haroonwaves.com';
const OG_IMAGE_URL = `${BASE_URL}/og-image.png`;
const DEFAULT_DOC_DESCRIPTION =
	'Documentation for Ramify JS — a reactive, TypeScript-first in-memory database with B+Tree indexes, range queries, and live React hooks.';

export const dynamicParams = false;

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
	const { slug } = await params;

	// Join slug parts back together
	const slugPath = slug.join('/');

	const blog = getContent(slugPath, {
		contentDirectory: process.cwd(),
		contentSubdirectory: 'content/docs',
	});

	if (!blog) {
		return {
			title: 'Documentation Not Found',
		};
	}

	const description = blog.metadata.description || DEFAULT_DOC_DESCRIPTION;

	return {
		title: blog.metadata.title,
		description,
		keywords: [
			'ramifyjs',
			'typescript database',
			'javascript database',
			'in-memory database',
			'documentation',
			blog.metadata.title,
		],
		alternates: {
			canonical: `/docs/${slugPath}`,
		},
		openGraph: {
			title: `${blog.metadata.title} | Ramify JS Documentation`,
			description,
			type: 'article',
			publishedTime: blog.metadata.date,
			url: `${BASE_URL}/docs/${slugPath}`,
			images: [
				{
					url: OG_IMAGE_URL,
					width: 1200,
					height: 630,
					alt: `${blog.metadata.title} | Ramify JS Documentation`,
				},
			],
		},
		twitter: {
			card: 'summary_large_image',
			title: `${blog.metadata.title} | Ramify JS`,
			description,
			images: [OG_IMAGE_URL],
		},
	};
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string[] }> }) {
	const { slug } = await params;

	// Join slug parts back together
	const slugPath = slug.join('/');

	const doc = getContent(slugPath, {
		contentDirectory: process.cwd(),
		contentSubdirectory: 'content/docs',
	});

	if (!doc) notFound();

	const breadcrumbData = {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: [
			{
				'@type': 'ListItem',
				position: 1,
				name: 'Home',
				item: BASE_URL,
			},
			{
				'@type': 'ListItem',
				position: 2,
				name: 'Documentation',
				item: `${BASE_URL}/docs`,
			},
			{
				'@type': 'ListItem',
				position: 3,
				name: doc.metadata.title,
				item: `${BASE_URL}/docs/${slugPath}`,
			},
		],
	};

	return (
		<article className="space-y-8">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData) }}
			/>
			<ContentRenderer
				body={doc.body}
				metadata={doc.metadata}
				showCategory={false}
				showDate={false}
				showReadingTime={false}
			/>
			<DocsNavigation />
		</article>
	);
}
