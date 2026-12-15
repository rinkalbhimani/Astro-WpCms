/**
 * WordPress REST API v2 client for Astro.
 * Reads the base URL from `import.meta.env.PUBLIC_WORDPRESS_API_URL` (or `WORDPRESS_API_URL`).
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
		sizes?: Record<
			string,
			{
				source_url: string;
				width: number;
				height: number;
			}
		>;
	};
}

export interface WPAuthor {
	id: number;
	name: string;
	slug: string;
	description?: string;
	avatar_urls?: Record<string, string>;
}

export interface WPCategory {
	id: number;
	name: string;
	slug: string;
	description?: string;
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
	tags?: number[];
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

export function getApiBaseUrl(): string {
	const baseUrl = (
		import.meta.env.PUBLIC_WORDPRESS_API_URL || import.meta.env.WORDPRESS_API_URL
	)?.trim();

	if (!baseUrl) {
		throw new Error(
			'PUBLIC_WORDPRESS_API_URL is not configured. Set it in your .env file (e.g. http://localhost/Astro-WpCms/wp-json/wp/v2).'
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

export async function getPosts(perPage = 10, page = 1): Promise<WPPost[]> {
	const posts = await wpFetch<WPPost[]>('posts', {
		per_page: perPage,
		page,
		_embed: 1,
		status: 'publish',
	});
	return Array.isArray(posts) ? posts : [];
}

export async function getAllPosts(): Promise<WPPost[]> {
	return getPosts(100, 1);
}

export async function getPostBySlug(slug: string): Promise<WPPost | null> {
	if (!slug) return null;
	const posts = await wpFetch<WPPost[]>('posts', {
		slug,
		_embed: 1,
	});
	return Array.isArray(posts) && posts.length > 0 ? posts[0] : null;
}

export async function getPages(perPage = 20): Promise<WPPage[]> {
	const pages = await wpFetch<WPPage[]>('pages', {
		per_page: perPage,
		_embed: 1,
		status: 'publish',
	});
	return Array.isArray(pages) ? pages : [];
}

export async function getPageBySlug(slug: string): Promise<WPPage | null> {
	if (!slug) return null;
	const pages = await wpFetch<WPPage[]>('pages', {
		slug,
		_embed: 1,
	});
	return Array.isArray(pages) && pages.length > 0 ? pages[0] : null;
}

export async function getCategories(perPage = 50): Promise<WPCategory[]> {
	const categories = await wpFetch<WPCategory[]>('categories', {
		per_page: perPage,
		orderby: 'count',
		order: 'desc',
	});
	return Array.isArray(categories) ? categories : [];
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

export function getAuthor(post: WPPost): WPAuthor | null {
	const author = post._embedded?.author?.[0];
	return author && author.name ? author : null;
}

export function getPostCategories(post: WPPost): WPCategory[] {
	const terms = post._embedded?.['wp:term']?.[0];
	return Array.isArray(terms) ? terms : [];
}

export function stripHtml(html: string | undefined | null): string {
	if (!html) return '';
	return html
		.replace(/<[^>]*>/g, ' ')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#039;|&apos;/g, "'")
		.replace(/&hellip;|\[&hellip;\]/g, '...')
		.replace(/\s+/g, ' ')
		.trim();
}

export function getExcerptText(
	post: { excerpt?: WPRenderedField; content?: WPRenderedField },
	maxLength = 155
): string {
	const raw = stripHtml(post.excerpt?.rendered) || stripHtml(post.content?.rendered);
	if (!raw) return '';
	if (raw.length <= maxLength) return raw;
	return `${raw.slice(0, maxLength).replace(/\s+\S*$/, '')}...`;
}

export function formatDate(dateString: string): string {
	if (!dateString) return '';
	return new Intl.DateTimeFormat('en-US', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
	}).format(new Date(dateString));
}

export function getRelatedPosts(
	currentPost: WPPost,
	allPosts: WPPost[],
	limit = 3
): WPPost[] {
	const others = allPosts.filter((p) => p.id !== currentPost.id);
	const currentCats = new Set(currentPost.categories ?? []);

	const scored = others.map((post) => {
		const overlap = (post.categories ?? []).filter((c) => currentCats.has(c)).length;
		return { post, overlap };
	});

	scored.sort((a, b) => b.overlap - a.overlap);
	return scored.slice(0, limit).map((item) => item.post);
}
