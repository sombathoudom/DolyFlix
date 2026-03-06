import { createHash } from "node:crypto";
import type { H3Event } from "h3";
import { z } from "zod";

const UPSTREAM_PATHS = {
	vip: "/api/dramabox/vip",
	dubindo: "/api/dramabox/dubindo",
	randomdrama: "/api/dramabox/randomdrama",
	foryou: "/api/dramabox/foryou",
	latest: "/api/dramabox/latest",
	trending: "/api/dramabox/trending",
	populersearch: "/api/dramabox/populersearch",
	search: "/api/dramabox/search",
	detail: "/api/dramabox/detail",
	allepisode: "/api/dramabox/allepisode",
} as const;

const ENDPOINT_MAP = UPSTREAM_PATHS;

const listItemSchema = z
	.object({
		bookId: z.coerce.string(),
		bookName: z.string().optional(),
		coverWap: z.string().optional(),
		cover: z.string().optional(),
		bookCover: z.string().optional(),
		introduction: z.string().optional(),
		chapterCount: z.number().optional(),
		tags: z.array(z.string()).optional(),
		tagNames: z.array(z.string()).optional(),
		tagV3s: z
			.array(
				z.object({
					tagName: z.string().optional(),
					tagEnName: z.string().optional(),
				}),
			)
			.optional(),
		rankVo: z
			.object({
				hotCode: z.string().optional(),
				sort: z.number().optional(),
			})
			.optional(),
		playCount: z.string().optional(),
		protagonist: z.string().optional(),
	})
	.passthrough();

const detailSchema = listItemSchema;

const episodeSchema = z
	.object({
		chapterId: z.coerce.string(),
		chapterIndex: z.number().optional(),
		chapterName: z.string().optional(),
		chapterImg: z.string().optional(),
		chargeChapter: z.boolean().optional(),
		isCharge: z.number().optional(),
		cdnList: z
			.array(
				z.object({
					cdnDomain: z.string().optional(),
					isDefault: z.number().optional(),
					videoPathList: z
						.array(
							z.object({
								quality: z.number().optional(),
								videoPath: z.string(),
								isDefault: z.number().optional(),
								isEntry: z.number().optional(),
								isVipEquity: z.number().optional(),
							}),
						)
						.optional(),
				}),
			)
			.optional(),
	})
	.passthrough();

const endpointQuerySchema = z.object({
	endpoint: z.enum([
		"vip",
		"dubindo",
		"randomdrama",
		"foryou",
		"latest",
		"trending",
		"populersearch",
		"search",
	]),
});

const dubindoQuerySchema = z.object({
	classify: z.enum(["terpopuler", "terbaru"]).default("terpopuler"),
	page: z.coerce.number().int().min(1).max(50).default(1),
});

const searchQuerySchema = z.object({
	query: z.string().trim().min(1).max(80),
});

const languageSchema = z.enum(["id", "en"]).default("id");

const bookIdSchema = z
	.string()
	.trim()
	.regex(/^\d{8,20}$/);

type CacheEntry = {
	value: unknown;
	expiresAt: number;
};

type RateEntry = {
	count: number;
	resetAt: number;
	blockedUntil: number;
};

type RateBucket = "list" | "search" | "detail" | "episode";

type SupportedLanguage = z.infer<typeof languageSchema>;

type RatePolicy = {
	limit: number;
	windowMs: number;
	blockMs: number;
};

const RATE_POLICIES: Record<RateBucket, RatePolicy> = {
	list: { limit: 100, windowMs: 60_000, blockMs: 5 * 60_000 },
	search: { limit: 40, windowMs: 60_000, blockMs: 8 * 60_000 },
	detail: { limit: 70, windowMs: 60_000, blockMs: 8 * 60_000 },
	episode: { limit: 12, windowMs: 60_000, blockMs: 12 * 60_000 },
};

const TTL_BY_ENDPOINT: Record<keyof typeof ENDPOINT_MAP, number> = {
	vip: 120,
	dubindo: 90,
	randomdrama: 45,
	foryou: 90,
	latest: 120,
	trending: 120,
	populersearch: 180,
	search: 60,
	detail: 240,
	allepisode: 180,
};

const globalCache = globalThis as typeof globalThis & {
	__dramaboxCache?: Map<string, CacheEntry>;
	__dramaboxRateLimit?: Map<string, RateEntry>;
	__dramaboxInFlight?: Map<string, Promise<unknown>>;
	__dramaboxTranslationCache?: Map<string, CacheEntry>;
};

if (!globalCache.__dramaboxCache) {
	globalCache.__dramaboxCache = new Map<string, CacheEntry>();
}

if (!globalCache.__dramaboxRateLimit) {
	globalCache.__dramaboxRateLimit = new Map<string, RateEntry>();
}

if (!globalCache.__dramaboxInFlight) {
	globalCache.__dramaboxInFlight = new Map<string, Promise<unknown>>();
}

if (!globalCache.__dramaboxTranslationCache) {
	globalCache.__dramaboxTranslationCache = new Map<string, CacheEntry>();
}

const cacheStore = globalCache.__dramaboxCache;
const rateStore = globalCache.__dramaboxRateLimit;
const inFlightStore = globalCache.__dramaboxInFlight;
const translationStore = globalCache.__dramaboxTranslationCache;

export type MovieSummary = {
	id: string;
	title: string;
	cover: string;
	introduction: string;
	chapterCount: number;
	tags: string[];
	tagsEn: string[];
	hotCode: string;
	playCount: string;
	protagonist: string;
};

export type EpisodeSource = {
	quality: number;
	videoPath: string;
	isVipEquity: boolean;
};

export type Episode = {
	id: string;
	index: number;
	name: string;
	poster: string;
	isLocked: boolean;
	sources: EpisodeSource[];
};

export type EpisodeListItem = Omit<Episode, "sources">;

function getClientIp(event: H3Event): string {
	const forwarded = getHeader(event, "x-forwarded-for");
	if (forwarded) {
		const first = forwarded.split(",")[0]?.trim();
		if (first) return first;
	}

	const realIp = getHeader(event, "x-real-ip");
	if (realIp) return realIp;

	return event.node.req.socket.remoteAddress ?? "unknown";
}

function getRateKey(event: H3Event): string {
	const userAgent = getHeader(event, "user-agent") ?? "unknown";
	const raw = `${getClientIp(event)}:${userAgent.slice(0, 120)}`;
	return createHash("sha256").update(raw).digest("hex");
}

function isLikelyBot(event: H3Event): boolean {
	const userAgent = (getHeader(event, "user-agent") ?? "").toLowerCase();
	if (!userAgent) return true;

	const signatures = [
		"curl",
		"wget",
		"postman",
		"insomnia",
		"python",
		"java",
		"go-http-client",
		"scrapy",
		"headless",
		"phantom",
		"node-fetch",
	];

	return signatures.some((signature) => userAgent.includes(signature));
}

function getCacheKey(
	endpoint: keyof typeof ENDPOINT_MAP,
	query: URLSearchParams,
): string {
	return `${endpoint}?${query.toString()}`;
}

function runGarbageCollection() {
	if (cacheStore.size < 500 && rateStore.size < 5000) return;

	const now = Date.now();
	for (const [key, entry] of cacheStore.entries()) {
		if (entry.expiresAt <= now) cacheStore.delete(key);
	}

	for (const [key, entry] of rateStore.entries()) {
		if (entry.resetAt <= now && entry.blockedUntil <= now)
			rateStore.delete(key);
	}
}

export function applySecurityHeaders(event: H3Event) {
	setHeader(event, "Referrer-Policy", "strict-origin-when-cross-origin");
	setHeader(event, "X-Content-Type-Options", "nosniff");
	setHeader(event, "X-Frame-Options", "SAMEORIGIN");
	setHeader(
		event,
		"Permissions-Policy",
		"camera=(), microphone=(), geolocation=() ",
	);
	setHeader(event, "Cross-Origin-Resource-Policy", "same-origin");

	if (process.env.NODE_ENV === "production") {
		setHeader(
			event,
			"Content-Security-Policy",
			"default-src 'self'; img-src 'self' https: data:; media-src 'self' https: blob:; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; frame-ancestors 'self';",
		);
	}
}

export function enforceRateLimit(event: H3Event, bucket: RateBucket) {
	const policy = RATE_POLICIES[bucket];
	const key = `${bucket}:${getRateKey(event)}`;
	const now = Date.now();
	const current = rateStore.get(key);
	const suspicious = isLikelyBot(event);
	const effectiveLimit =
		suspicious && (bucket === "search" || bucket === "episode")
			? Math.max(4, Math.floor(policy.limit * 0.5))
			: policy.limit;

	if (!current || current.resetAt <= now) {
		rateStore.set(key, {
			count: 1,
			resetAt: now + policy.windowMs,
			blockedUntil: 0,
		});
		return;
	}

	if (current.blockedUntil > now) {
		throw createError({
			statusCode: 429,
			statusMessage: "Too many requests. Please try again later.",
		});
	}

	current.count += 1;
	if (current.count > effectiveLimit) {
		current.blockedUntil = now + policy.blockMs;
		throw createError({
			statusCode: 429,
			statusMessage: "Rate limit exceeded. Please slow down.",
		});
	}
}

function getBaseUrl(event: H3Event): string {
	const config = useRuntimeConfig(event);
	const baseUrl = String(config.dramaboxBaseUrl ?? "").trim();
	if (!baseUrl) {
		throw createError({
			statusCode: 500,
			statusMessage: "Drama source is not configured.",
		});
	}

	const withoutPath = baseUrl.replace(/\/api\/dramabox(?:\/[a-z]+)?\/?$/i, "");
	return withoutPath.replace(/\/+$/, "");
}

function getTimeout(event: H3Event): number {
	const config = useRuntimeConfig(event);
	const timeout = Number(config.dramaboxTimeoutMs ?? 10_000);
	if (!Number.isFinite(timeout)) return 10_000;
	return Math.min(Math.max(timeout, 1000), 20_000);
}

function isLikelyIndonesian(text: string): boolean {
	const lowered = text.toLowerCase();
	const words = [
		"yang",
		"dan",
		"untuk",
		"dengan",
		"adalah",
		"sang",
		"dalam",
		"setelah",
		"karena",
		"hingga",
		"menjadi",
		"istri",
		"suami",
		"kembali",
	];

	return words.some(
		(word) => lowered.includes(` ${word} `) || lowered.startsWith(`${word} `),
	);
}

async function translateToEnglish(
	event: H3Event,
	text: string,
): Promise<string> {
	const value = text.trim();
	if (!value) return value;
	if (!isLikelyIndonesian(` ${value} `)) return value;

	const cacheKey = `en:${value}`;
	const cached = translationStore.get(cacheKey);
	if (cached && cached.expiresAt > Date.now()) {
		return String(cached.value);
	}

	try {
		const endpoint = "https://translate.googleapis.com/translate_a/single";
		const result = await $fetch<unknown>(endpoint, {
			query: {
				client: "gtx",
				sl: "id",
				tl: "en",
				dt: "t",
				q: value,
			},
			timeout: Math.min(getTimeout(event), 12_000),
			retry: 0,
		});

		if (Array.isArray(result) && Array.isArray(result[0])) {
			const translated = (result[0] as unknown[])
				.map((segment) =>
					Array.isArray(segment) ? String(segment[0] ?? "") : "",
				)
				.join("")
				.trim();

			if (translated) {
				translationStore.set(cacheKey, {
					value: translated,
					expiresAt: Date.now() + 12 * 60 * 60 * 1000,
				});
				return translated;
			}
		}
	} catch {
		// graceful fallback
	}

	return value;
}

async function fetchUpstream<T>(
	event: H3Event,
	endpoint: keyof typeof ENDPOINT_MAP,
	query: URLSearchParams,
): Promise<T> {
	runGarbageCollection();

	const cacheKey = getCacheKey(endpoint, query);
	const now = Date.now();
	const cached = cacheStore.get(cacheKey);
	if (cached && cached.expiresAt > now) {
		return cached.value as T;
	}

	const running = inFlightStore.get(cacheKey);
	if (running) {
		return running as Promise<T>;
	}

	const url = `${getBaseUrl(event)}${ENDPOINT_MAP[endpoint]}${query.size > 0 ? `?${query.toString()}` : ""}`;

	const request = $fetch<T>(url, {
		timeout: getTimeout(event),
		retry: 1,
		retryDelay: 250,
		headers: {
			accept: "application/json",
		},
	})
		.then((result) => {
			cacheStore.set(cacheKey, {
				value: result,
				expiresAt: Date.now() + TTL_BY_ENDPOINT[endpoint] * 1000,
			});
			return result;
		})
		.catch((error: unknown) => {
			throw createError({
				statusCode: 502,
				statusMessage: "Movie service is temporarily unavailable.",
				data: {
					endpoint,
					reason: error instanceof Error ? error.message : "unknown-error",
				},
			});
		})
		.finally(() => {
			inFlightStore.delete(cacheKey);
		});

	inFlightStore.set(cacheKey, request as Promise<unknown>);
	return request as Promise<T>;
}

function pickCover(raw: z.infer<typeof listItemSchema>): string {
	return raw.coverWap ?? raw.cover ?? raw.bookCover ?? "";
}

function extractListPayload(endpoint: string, payload: unknown): unknown[] {
	if (Array.isArray(payload)) return payload;

	if (!payload || typeof payload !== "object") return [];

	const root = payload as Record<string, unknown>;

	if (endpoint === "vip") {
		const columns = root.columnVoList;
		if (Array.isArray(columns)) {
			return columns.flatMap((column) => {
				if (!column || typeof column !== "object") return [];
				const list = (column as Record<string, unknown>).bookList;
				return Array.isArray(list) ? list : [];
			});
		}
	}

	const candidates = [root.data, root.list, root.result, root.items];
	for (const candidate of candidates) {
		if (Array.isArray(candidate)) return candidate;
	}

	return [];
}

export function normalizeMovie(
	raw: z.infer<typeof listItemSchema>,
): MovieSummary {
	return {
		id: raw.bookId,
		title: raw.bookName ?? "Untitled",
		cover: pickCover(raw),
		introduction: raw.introduction ?? "",
		chapterCount: raw.chapterCount ?? 0,
		tags: raw.tags ?? raw.tagNames ?? [],
		tagsEn: (raw.tagV3s ?? [])
			.map((tag) => tag.tagEnName?.trim() ?? "")
			.filter((tag) => tag.length > 0),
		hotCode: raw.rankVo?.hotCode ?? "",
		playCount: raw.playCount ?? "",
		protagonist: raw.protagonist ?? "",
	};
}

async function normalizeMovieByLanguage(
	event: H3Event,
	raw: z.infer<typeof listItemSchema>,
	language: SupportedLanguage,
): Promise<MovieSummary> {
	const normalized = normalizeMovie(raw);
	if (language !== "en") return normalized;

	const [title, introduction] = await Promise.all([
		translateToEnglish(event, normalized.title),
		translateToEnglish(event, normalized.introduction),
	]);

	return {
		...normalized,
		title,
		introduction,
	};
}

export async function getListEndpoint(
	event: H3Event,
	inputEndpoint: string,
	query: Record<string, string | number | undefined> = {},
	language: SupportedLanguage = "id",
): Promise<MovieSummary[]> {
	const { endpoint } = endpointQuerySchema.parse({ endpoint: inputEndpoint });

	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === "") continue;
		params.set(key, String(value));
	}

	const data = await fetchUpstream<unknown>(event, endpoint, params);
	const extracted = extractListPayload(endpoint, data);
	const parsed = z.array(listItemSchema).parse(extracted);

	return Promise.all(
		parsed.map((item) => normalizeMovieByLanguage(event, item, language)),
	);
}

export async function getDubindo(
	event: H3Event,
	query: Record<string, unknown>,
	language: SupportedLanguage = "id",
) {
	const parsedQuery = dubindoQuerySchema.parse(query);
	return getListEndpoint(event, "dubindo", parsedQuery, language);
}

export async function searchMovies(
	event: H3Event,
	query: Record<string, unknown>,
	language: SupportedLanguage = "id",
) {
	const parsedQuery = searchQuerySchema.parse(query);
	return getListEndpoint(event, "search", parsedQuery, language);
}

export async function getMovieDetail(
	event: H3Event,
	rawBookId: string,
	language: SupportedLanguage = "id",
): Promise<MovieSummary> {
	const bookId = bookIdSchema.parse(rawBookId);
	const params = new URLSearchParams({ bookId });
	const data = await fetchUpstream<unknown>(event, "detail", params);
	const parsed = detailSchema.parse(data);
	return normalizeMovieByLanguage(event, parsed, language);
}

function normalizeEpisode(raw: z.infer<typeof episodeSchema>): Episode {
	const allSources = (raw.cdnList ?? [])
		.flatMap((cdn) => cdn.videoPathList ?? [])
		.map((source) => ({
			quality: source.quality ?? 0,
			videoPath: source.videoPath,
			isVipEquity: Boolean(source.isVipEquity),
		}));

	const deduped = Array.from(
		new Map(allSources.map((source) => [source.quality, source])).values(),
	).sort((a, b) => b.quality - a.quality);

	return {
		id: raw.chapterId,
		index: raw.chapterIndex ?? 0,
		name: raw.chapterName ?? `Episode ${(raw.chapterIndex ?? 0) + 1}`,
		poster: raw.chapterImg ?? "",
		isLocked: raw.chargeChapter ?? raw.isCharge === 1,
		sources: deduped,
	};
}

async function normalizeEpisodeByLanguage(
	event: H3Event,
	raw: z.infer<typeof episodeSchema>,
	language: SupportedLanguage,
): Promise<Episode> {
	const normalized = normalizeEpisode(raw);
	if (language !== "en") return normalized;

	return {
		...normalized,
		name: await translateToEnglish(event, normalized.name),
	};
}

export async function getAllEpisodes(
	event: H3Event,
	rawBookId: string,
	language: SupportedLanguage = "id",
): Promise<Episode[]> {
	const bookId = bookIdSchema.parse(rawBookId);
	const params = new URLSearchParams({ bookId });
	const data = await fetchUpstream<unknown>(event, "allepisode", params);
	const parsed = z.array(episodeSchema).parse(data);
	const normalized = await Promise.all(
		parsed.map((item) => normalizeEpisodeByLanguage(event, item, language)),
	);
	return normalized.sort((a, b) => a.index - b.index);
}

export async function getEpisodeList(
	event: H3Event,
	rawBookId: string,
	language: SupportedLanguage = "id",
): Promise<EpisodeListItem[]> {
	const episodes = await getAllEpisodes(event, rawBookId, language);
	return episodes.map(({ sources: _sources, ...episode }) => episode);
}

export async function getEpisodeStream(
	event: H3Event,
	rawBookId: string,
	rawEpisodeId: string,
	language: SupportedLanguage = "id",
) {
	const episodes = await getAllEpisodes(event, rawBookId, language);
	const episodeId = rawEpisodeId.trim();
	const episode = episodes.find((item) => item.id === episodeId);
	if (!episode) {
		throw createError({
			statusCode: 404,
			statusMessage: "Episode not found.",
		});
	}

	const source = preferredSource(episode.sources);
	if (!source) {
		throw createError({
			statusCode: 404,
			statusMessage: "No playable source.",
		});
	}

	return {
		episodeId: episode.id,
		episodeName: episode.name,
		poster: episode.poster,
		quality: source.quality,
		streamUrl: source.videoPath,
	};
}

export function getLanguage(input: unknown): SupportedLanguage {
	return languageSchema.parse(input);
}

export function preferredSource(sources: EpisodeSource[]) {
	if (sources.length === 0) return null;

	const rankedQuality = [720, 540, 360, 1080, 144];
	for (const quality of rankedQuality) {
		const matched = sources.find((source) => source.quality === quality);
		if (matched) return matched;
	}

	return sources[0] ?? null;
}
