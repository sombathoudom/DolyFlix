import { z } from "zod";
import {
	enforceRateLimit,
	getDubindo,
	getLanguage,
	getListEndpoint,
	type MovieSummary,
} from "../../../utils/dramabox";

const sectionSchema = z.enum([
	"trending",
	"latest",
	"foryou",
	"vip",
	"randomdrama",
]);

const querySchema = z.object({
	page: z.coerce.number().int().min(1).max(50).default(1),
	size: z.coerce.number().int().min(10).max(30).default(20),
});

type FeedSource =
	| {
			kind: "endpoint";
			endpoint: "trending" | "latest" | "foryou" | "vip" | "randomdrama";
	  }
	| {
			kind: "dubindo";
			classify: "terpopuler" | "terbaru";
	  };

const endpointRotation: Record<z.infer<typeof sectionSchema>, FeedSource[]> = {
	trending: [
		{ kind: "endpoint", endpoint: "trending" },
		{ kind: "endpoint", endpoint: "latest" },
		{ kind: "endpoint", endpoint: "foryou" },
		{ kind: "endpoint", endpoint: "vip" },
		{ kind: "dubindo", classify: "terpopuler" },
	],
	latest: [
		{ kind: "endpoint", endpoint: "latest" },
		{ kind: "endpoint", endpoint: "trending" },
		{ kind: "endpoint", endpoint: "foryou" },
		{ kind: "endpoint", endpoint: "vip" },
		{ kind: "dubindo", classify: "terbaru" },
	],
	foryou: [
		{ kind: "endpoint", endpoint: "foryou" },
		{ kind: "endpoint", endpoint: "trending" },
		{ kind: "endpoint", endpoint: "latest" },
		{ kind: "endpoint", endpoint: "vip" },
		{ kind: "dubindo", classify: "terpopuler" },
	],
	vip: [
		{ kind: "endpoint", endpoint: "vip" },
		{ kind: "endpoint", endpoint: "trending" },
		{ kind: "endpoint", endpoint: "latest" },
		{ kind: "endpoint", endpoint: "foryou" },
		{ kind: "dubindo", classify: "terbaru" },
	],
	randomdrama: [
		{ kind: "endpoint", endpoint: "randomdrama" },
		{ kind: "endpoint", endpoint: "trending" },
		{ kind: "endpoint", endpoint: "latest" },
		{ kind: "endpoint", endpoint: "foryou" },
		{ kind: "dubindo", classify: "terpopuler" },
	],
};

async function getFromSource(
	event: Parameters<typeof getListEndpoint>[0],
	source: FeedSource,
	page: number,
	language: Parameters<typeof getListEndpoint>[3],
) {
	if (source.kind === "endpoint") {
		return getListEndpoint(event, source.endpoint, {}, language);
	}

	return getDubindo(
		event,
		{
			classify: source.classify,
			page: ((page - 1) % 10) + 1,
		},
		language,
	);
}

export default defineEventHandler(async (event) => {
	enforceRateLimit(event, "list");
	const section = sectionSchema.parse(getRouterParam(event, "section") ?? "");
	const query = querySchema.parse(getQuery(event));
	const language = getLanguage(getQuery(event).lang);

	const rotation = endpointRotation[section];
	const activeSources: FeedSource[] = [
		rotation[(query.page - 1) % rotation.length] ?? {
			kind: "endpoint",
			endpoint: "trending",
		},
		rotation[query.page % rotation.length] ?? {
			kind: "endpoint",
			endpoint: "latest",
		},
		{ kind: "endpoint", endpoint: "randomdrama" },
		{
			kind: "dubindo",
			classify: query.page % 2 === 0 ? "terbaru" : "terpopuler",
		},
	];

	const chunks = await Promise.all(
		activeSources.map((source) =>
			getFromSource(event, source, query.page, language),
		),
	);

	const flattened = chunks.flat();
	const uniquePerPage = Array.from(
		new Map(
			flattened.map((item) => [`${item.id}-${item.title}`, item]),
		).values(),
	);

	const items = uniquePerPage.slice(0, query.size);

	return {
		section,
		page: query.page,
		size: query.size,
		items,
		hasMore: items.length > 0 && query.page < 30,
	};
});
