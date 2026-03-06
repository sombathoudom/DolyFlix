import {
	enforceRateLimit,
	getLanguage,
	getMovieDetail,
} from "../../../utils/dramabox";

export default defineEventHandler(async (event) => {
	enforceRateLimit(event, "detail");
	const bookId = getRouterParam(event, "bookId") ?? "";
	const query = getQuery(event);
	const language = getLanguage(query.lang);
	return getMovieDetail(event, bookId, language);
});
