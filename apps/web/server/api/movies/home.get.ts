import {
	enforceRateLimit,
	getDubindo,
	getLanguage,
	getListEndpoint,
} from "../../utils/dramabox";

export default defineEventHandler(async (event) => {
	enforceRateLimit(event, "list");
	const query = getQuery(event);
	const language = getLanguage(query.lang);
	const take = <T>(items: T[], size: number) => items.slice(0, size);
	const trendingLimit = 5;
	const latestLimit = 5;
	const defaultLimit = 8;

	const [
		trending,
		latest,
		forYou,
		vip,
		populerSearch,
		dubindoPopular,
		dubindoLatest,
		randomDrama,
	] = await Promise.all([
		getListEndpoint(event, "trending", {}, language),
		getListEndpoint(event, "latest", {}, language),
		getListEndpoint(event, "foryou", {}, language),
		getListEndpoint(event, "vip", {}, language),
		getListEndpoint(event, "populersearch", {}, language),
		getDubindo(event, { classify: "terpopuler", page: 1 }, language),
		getDubindo(event, { classify: "terbaru", page: 1 }, language),
		getListEndpoint(event, "randomdrama", {}, language),
	]);

	return {
		trending: take(trending, trendingLimit),
		latest: take(latest, latestLimit),
		forYou: take(forYou, defaultLimit),
		vip: take(vip, defaultLimit),
		populerSearch: take(populerSearch, defaultLimit),
		dubindo: {
			terpopuler: take(dubindoPopular, defaultLimit),
			terbaru: take(dubindoLatest, defaultLimit),
		},
		randomDrama: take(randomDrama, defaultLimit),
	};
});
