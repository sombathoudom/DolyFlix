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

export type EpisodeStreamPayload = {
	episodeId: string;
	episodeName: string;
	poster: string;
	quality: number;
	streamUrl: string;
};

export type HomePayload = {
	trending: MovieSummary[];
	latest: MovieSummary[];
	forYou: MovieSummary[];
	vip: MovieSummary[];
	populerSearch: MovieSummary[];
	dubindo: {
		terpopuler: MovieSummary[];
		terbaru: MovieSummary[];
	};
	randomDrama: MovieSummary[];
};

export type MovieFeedPayload = {
	section: "trending" | "latest" | "foryou" | "vip" | "randomdrama";
	page: number;
	size: number;
	items: MovieSummary[];
	hasMore: boolean;
};
