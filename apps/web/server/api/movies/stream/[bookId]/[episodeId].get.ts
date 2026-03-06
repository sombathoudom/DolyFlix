import {
	enforceRateLimit,
	getEpisodeStream,
	getLanguage,
} from "../../../../utils/dramabox";

export default defineEventHandler(async (event) => {
	enforceRateLimit(event, "episode");
	const bookId = getRouterParam(event, "bookId") ?? "";
	const episodeId = getRouterParam(event, "episodeId") ?? "";
	const query = getQuery(event);
	const language = getLanguage(query.lang);
	setHeader(event, "Cache-Control", "no-store");
	return getEpisodeStream(event, bookId, episodeId, language);
});
