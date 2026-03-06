export const API_PREFIX = "/api/movies";

export const API_PATHS = {
	home: () => `${API_PREFIX}/home`,
	search: () => `${API_PREFIX}/search`,
	trending: () => `${API_PREFIX}/trending`,
	latest: () => `${API_PREFIX}/latest`,
	feed: (section: string) => `${API_PREFIX}/feed/${section}`,
	detail: (movieId: string) => `${API_PREFIX}/detail/${movieId}`,
	episodeList: (movieId: string) => `${API_PREFIX}/allepisode/${movieId}`,
	stream: (movieId: string, episodeId: string) =>
		`${API_PREFIX}/stream/${movieId}/${episodeId}`,
};

export const APP_PATHS = {
	home: "/",
	searchAnchor: "/#search",
	browse: (section: string) => `/browse/${section}`,
	movie: (movieId: string) => `/movie/${movieId}`,
};
