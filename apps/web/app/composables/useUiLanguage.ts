export type UiLanguage = "id" | "en";

const TRANSLATIONS = {
	id: {
		home: "Home",
		trending: "Trending",
		latest: "Terbaru",
		forYou: "Untuk Kamu",
		search: "Cari",
		topTrending: "Top Trending",
		latestReleases: "Rilis Terbaru",
		randomPicks: "Pilihan Acak",
		dubIndo: "Dub Indo",
		vipCollection: "Koleksi VIP",
		continueWatching: "Lanjut Menonton",
		searchResults: "Hasil Pencarian",
		noMovieFound: "Film tidak ditemukan",
		searchHint: "Coba kata kunci lain atau gunakan pencarian populer.",
		loadAllEpisodes: "Muat semua episode",
		videoPlayer: "Pemutar Video",
		episodes: "Episode",
		backToHome: "Kembali ke Home",
		backToTop: "Ke Atas",
	},
	en: {
		home: "Home",
		trending: "Trending",
		latest: "Latest",
		forYou: "For You",
		search: "Search",
		topTrending: "Top Trending",
		latestReleases: "Latest Releases",
		randomPicks: "Random Picks",
		dubIndo: "Dub Indo",
		vipCollection: "VIP Collection",
		continueWatching: "Continue Watching",
		searchResults: "Search Results",
		noMovieFound: "No movie found",
		searchHint: "Try another keyword or use the popular quick searches.",
		loadAllEpisodes: "Load all episodes",
		videoPlayer: "Video Player",
		episodes: "Episodes",
		backToHome: "Back to Home",
		backToTop: "Top",
	},
} as const;

type TranslationKey = keyof (typeof TRANSLATIONS)["en"];

export function useUiLanguage() {
	const language = useState<UiLanguage>("ui-language", () => "id");

	function setLanguage(next: UiLanguage) {
		language.value = next;
	}

	function t(key: TranslationKey) {
		return TRANSLATIONS[language.value][key];
	}

	if (import.meta.client) {
		onMounted(() => {
			const stored = localStorage.getItem("ui-language");
			if (stored === "id" || stored === "en") {
				language.value = stored;
			}
		});

		watch(language, (value) => {
			localStorage.setItem("ui-language", value);
		});
	}

	return {
		language,
		setLanguage,
		t,
	};
}
