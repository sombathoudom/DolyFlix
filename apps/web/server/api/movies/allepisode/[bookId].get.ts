import {
	enforceRateLimit,
	getEpisodeList,
	getLanguage,
} from "../../../utils/dramabox";

export default defineEventHandler(async (event) => {
	enforceRateLimit(event, "episode");
	const bookId = getRouterParam(event, "bookId") ?? "";
	const query = getQuery(event);
	const language = getLanguage(query.lang);
	setHeader(event, "Cache-Control", "no-store");
	return getEpisodeList(event, bookId, language);
});
