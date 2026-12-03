import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import Header from '@/app/header';

import '@haroonwaves/blog-kit-react/dist/index.css'; // For Prism styles
import '@haroonwaves/blog-kit-react/dist/style.css'; // For Component styles
import './globals.css';

const geistSans = Geist({
	variable: '--font-geist-sans',
	subsets: ['latin'],
});

const geistMono = Geist_Mono({
	variable: '--font-geist-mono',
	subsets: ['latin'],
});

export const metadata: Metadata = {
	title: {
		default: 'Ramify JS — Reactive In-Memory TypeScript & JavaScript Database',
		template: '%s | Ramify JS',
	},
	description:
		'Fast, zero-dependency in-memory database for TypeScript, React, Edge, and Node.js. Features B+Tree indexes, fluent range queries, lazy immutability, and synchronous live hooks.',
	keywords: [
		'in-memory database',
		'typescript database',
		'javascript database',
		'reactive database',
		'ramifyjs',
		'ramify js',
		'btree index',
		'useLiveQuery',
		'react live query',
		'client-side database',
		'edge database',
		'browser database',
		'observable queries',
		'in-process database',
	],
	authors: [{ name: 'Haroon' }],
	creator: 'Haroon',
	publisher: 'Haroon',
	icons: {
		icon: '/favicon.svg',
		apple: '/favicon.svg',
	},
	metadataBase: new URL('https://ramifyjs.haroonwaves.com'),
	alternates: {
		canonical: '/',
	},
	openGraph: {
		type: 'website',
		locale: 'en_US',
		url: 'https://ramifyjs.haroonwaves.com',
		title: 'Ramify JS — Reactive In-Memory TypeScript & JavaScript Database',
		description:
			'Fast, zero-dependency in-memory database for TypeScript, React, Edge, and Node.js. Features B+Tree indexes, fluent range queries, lazy immutability, and synchronous live hooks.',
		siteName: 'Ramify JS',
		images: [
			{
				url: 'https://ramifyjs.haroonwaves.com/og-image.png',
				width: 1200,
				height: 630,
				alt: 'Ramify JS — Reactive In-Memory TypeScript & JavaScript Database',
			},
		],
	},
	twitter: {
		card: 'summary_large_image',
		title: 'Ramify JS — Reactive In-Memory TypeScript & JavaScript Database',
		description:
			'Zero-dependency, TypeScript-first in-memory database with B+Tree indexes, range queries, lazy immutability, and React live hooks.',
		creator: '@haroonwaves',
		images: ['https://ramifyjs.haroonwaves.com/og-image.png'],
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			'max-video-preview': -1,
			'max-image-preview': 'large',
			'max-snippet': -1,
		},
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
				<ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
					<Header />
					{children}
				</ThemeProvider>
			</body>
		</html>
	);
}
