/**
 * WordPress REST API v2 client for Astro.
 * Reads the base URL from `import.meta.env.WORDPRESS_API_URL`.
 */

export interface WPRenderedField {
	rendered: string;
}

export interface WPMedia {
	id: number;
	source_url: string;
	alt_text: string;
	media_details?: {
		width?: number;
		height?: number;
	};
}

export interface WPAuthor {
	id: number;
	name: string;
	slug: string;
	avatar_urls?: Record<string, string>;
}

export interface WPCategory {
	id: number;
	name: string;
	slug: string;
	count: number;
}

export interface WPPost {
	id: number;
	date: string;
	modified: string;
	slug: string;
	status: string;
	link: string;
	title: WPRenderedField;
	content: WPRenderedField;
	excerpt: WPRenderedField;
	author: number;
	featured_media: number;
	categories: number[];
	_embedded?: {
		author?: WPAuthor[];
		'wp:featuredmedia'?: WPMedia[];
		'wp:term'?: WPCategory[][];
	};
}

export interface WPPage {
	id: number;
	date: string;
	modified: string;
	slug: string;
	status: string;
	link: string;
	title: WPRenderedField;
	content: WPRenderedField;
	excerpt: WPRenderedField;
	featured_media: number;
	_embedded?: {
		'wp:featuredmedia'?: WPMedia[];
	};
}

function getApiBaseUrl(): string {
	const baseUrl = import.meta.env.WORDPRESS_API_URL?.trim();
	if (!baseUrl) {
		throw new Error(
			'WORDPRESS_API_URL is not configured. Set it in your .env file (e.g. http://localhost/Astro-WpCms/wp-json/wp/v2).'
		);
	}
	return baseUrl.replace(/\/+$/, '');
}

/**
 * Fetch JSON data from a WordPress REST API v2 endpoint.
 */
export async function wpFetch<T>(
	endpoint: string,
	params: Record<string, string | number | boolean> = {}
): Promise<T> {
	const baseUrl = getApiBaseUrl();
	const cleanEndpoint = endpoint.replace(/^\/+/, '');
	const url = new URL(`${baseUrl}/${cleanEndpoint}`);

	for (const [key, value] of Object.entries(params)) {
		url.searchParams.set(key, String(value));
	}

	const response = await fetch(url.toString(), {
		headers: {
			Accept: 'application/json',
		},
	});

	if (!response.ok) {
		throw new Error(
			`WordPress API request failed (${response.status} ${response.statusText}): ${url.toString()}`
		);
	}

	return (await response.json()) as T;
}

export async function getPosts(perPage = 20): Promise<WPPost[]> {
	return wpFetch<WPPost[]>('posts', {
		per_page: perPage,
		_embed: 1,
	});
}

export async function getPostBySlug(slug: string): Promise<WPPost | null> {
	const posts = await wpFetch<WPPost[]>('posts', {
		slug,
		_embed: 1,
	});
	return posts[0] ?? null;
}

export async function getPages(perPage = 20): Promise<WPPage[]> {
	return wpFetch<WPPage[]>('pages', {
		per_page: perPage,
		_embed: 1,
	});
}

export async function getPageBySlug(slug: string): Promise<WPPage | null> {
	const pages = await wpFetch<WPPage[]>('pages', {
		slug,
		_embed: 1,
	});
	return pages[0] ?? null;
}

export function getFeaturedImage(item: {
	_embedded?: { 'wp:featuredmedia'?: WPMedia[] };
}): WPMedia | null {
	const media = item._embedded?.['wp:featuredmedia']?.[0];
	if (!media || !media.source_url) {
		return null;
	}
	return media;
}

export function formatDate(dateString: string): string {
	return new Intl.DateTimeFormat('en-US', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
	}).format(new Date(dateString));
}
