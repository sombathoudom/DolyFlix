import {
	enforceRateLimit,
	getDubindo,
	getLanguage,
	getListEndpoint,
	searchMovies,
} from "../../utils/dramabox";

const LIST_ENDPOINTS = new Set([
	"vip",
	"randomdrama",
	"foryou",
	"latest",
	"trending",
	"populersearch",
]);

export default defineEventHandler(async (event) => {
	const endpoint = getRouterParam(event, "endpoint") ?? "";
	const query = getQuery(event);
	const language = getLanguage(query.lang);

	if (endpoint === "search") {
		enforceRateLimit(event, "search");
		return searchMovies(event, query, language);
	}

	if (endpoint === "dubindo") {
		enforceRateLimit(event, "list");
		return getDubindo(event, query, language);
	}

	if (LIST_ENDPOINTS.has(endpoint)) {
		enforceRateLimit(event, "list");
		const passthroughQuery: Record<string, string | number | undefined> = {};
		for (const [key, value] of Object.entries(query)) {
			if (key === "lang" || value === null || value === undefined) continue;
			if (Array.isArray(value)) {
				const first = value[0];
				if (typeof first === "string" || typeof first === "number") {
					passthroughQuery[key] = first;
				}
				continue;
			}

			if (typeof value === "string" || typeof value === "number") {
				passthroughQuery[key] = value;
			}
		}
		return getListEndpoint(event, endpoint, passthroughQuery, language);
	}

	throw createError({
		statusCode: 404,
		statusMessage: "Movie endpoint not found.",
	});
});
