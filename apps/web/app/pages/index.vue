<script setup lang="ts">
import { API_PATHS, APP_PATHS } from "~/constants/paths";
import type { HomePayload, MovieSummary } from "~/types/movie";
import { revealId, STORE_KEYS } from "~/utils/opaque";

type ContinueWatchingItem = {
	movieRef: string;
	title: string;
	cover: string;
	episodeName: string;
	seconds: number;
	updatedAt: number;
};

type HomeCachePayload = {
	updatedAt: number;
	data: HomePayload;
};

const EMPTY_HOME: HomePayload = {
	trending: [],
	latest: [],
	forYou: [],
	vip: [],
	populerSearch: [],
	dubindo: {
		terpopuler: [],
		terbaru: [],
	},
	randomDrama: [],
};

const HOME_CACHE_TTL_MS = 10 * 60 * 1000;

useSeoMeta({
	title: "Movie Hub - Trending & Fast Streaming",
	description:
		"Find trending dramas, latest episodes, and discover recommendations with a fast and clean movie experience.",
	ogTitle: "Movie Hub",
	ogDescription:
		"Clean, responsive movie website with trending titles, search, and smart episode browsing.",
	twitterCard: "summary_large_image",
});

const searchText = ref("");
const debouncedSearch = ref("");
const activeDubindoTab = ref<"terpopuler" | "terbaru">("terpopuler");
const { language, t } = useUiLanguage();

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(searchText, (value) => {
	if (searchTimer) clearTimeout(searchTimer);
	searchTimer = setTimeout(() => {
		debouncedSearch.value = value.trim();
	}, 350);
});

const {
	data: homeData,
	pending: homePending,
	error: homeError,
	refresh: refreshHome,
} = await useFetch<HomePayload>(API_PATHS.home(), {
	default: () => EMPTY_HOME,
	server: true,
	query: {
		lang: language,
	},
	watch: [language],
});

const { data: searchResults, pending: searchPending } = await useAsyncData<
	MovieSummary[]
>(
	"movie-search",
	async () => {
		if (!debouncedSearch.value) return [];
		return $fetch<MovieSummary[]>(API_PATHS.search(), {
			query: {
				query: debouncedSearch.value,
				lang: language.value,
			},
		});
	},
	{
		watch: [debouncedSearch, language],
		default: () => [],
	},
);

const sectionCards = computed(() => {
	if (!homeData.value) return EMPTY_HOME;
	return homeData.value;
});

const dubindoList = computed(
	() => sectionCards.value.dubindo[activeDubindoTab.value] ?? [],
);

const quickSearchKeywords = computed(() =>
	sectionCards.value.populerSearch.slice(0, 8),
);

const trendingMovies = computed(() => sectionCards.value.trending.slice(0, 5));
const latestMovies = computed(() => sectionCards.value.latest.slice(0, 5));
const heroSpotlight = computed(() => {
	const pool = [...sectionCards.value.trending, ...sectionCards.value.latest];
	return Array.from(
		new Map(pool.map((movie) => [movie.id, movie])).values(),
	).slice(0, 2);
});

function chooseKeyword(keyword: string) {
	searchText.value = keyword;
}

const displayList = computed(() => {
	if (!debouncedSearch.value) return trendingMovies.value;
	return searchResults.value;
});

const hasSearchResult = computed(
	() => !debouncedSearch.value || displayList.value.length > 0,
);

const continueWatching = ref<ContinueWatchingItem[]>([]);
const showBackToTop = ref(false);

function onWindowScroll() {
	showBackToTop.value = window.scrollY > 520;
}

function scrollToTop() {
	window.scrollTo({ top: 0, behavior: "smooth" });
}

function hasUsableHomeData(payload: HomePayload | null | undefined) {
	if (!payload) return false;
	return (
		payload.trending.length > 0 ||
		payload.latest.length > 0 ||
		payload.forYou.length > 0 ||
		payload.vip.length > 0
	);
}

function readCachedHomeData(): HomePayload | null {
	if (!import.meta.client) return null;
	const cacheKey = STORE_KEYS.homeCache(language.value);

	try {
		const raw = localStorage.getItem(cacheKey);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as HomeCachePayload;
		if (!parsed?.updatedAt || !parsed?.data) return null;
		if (Date.now() - parsed.updatedAt > HOME_CACHE_TTL_MS) return null;
		return parsed.data;
	} catch {
		return null;
	}
}

function writeCachedHomeData(payload: HomePayload) {
	if (!import.meta.client || !hasUsableHomeData(payload)) return;
	const cacheKey = STORE_KEYS.homeCache(language.value);

	const cachePayload: HomeCachePayload = {
		updatedAt: Date.now(),
		data: payload,
	};

	try {
		localStorage.setItem(cacheKey, JSON.stringify(cachePayload));
	} catch {
		// ignore cache write failures
	}
}

async function hydrateCriticalMovies() {
	try {
		const [trending, latest] = await Promise.all([
			$fetch<MovieSummary[]>(API_PATHS.trending(), {
				query: { lang: language.value },
			}),
			$fetch<MovieSummary[]>(API_PATHS.latest(), {
				query: { lang: language.value },
			}),
		]);

		homeData.value = {
			...(homeData.value ?? EMPTY_HOME),
			trending: trending.slice(0, 5),
			latest: latest.slice(0, 5),
		};
	} catch {
		// fallback fetch error ignored
	}
}

watch(
	() => homeData.value,
	(value) => {
		if (!hasUsableHomeData(value)) return;
		writeCachedHomeData(value);
	},
	{ deep: true },
);

onMounted(() => {
	const cachedHomeData = readCachedHomeData();
	if (!hasUsableHomeData(homeData.value) && cachedHomeData) {
		homeData.value = cachedHomeData;
	}

	refreshHome();

	if (!hasUsableHomeData(homeData.value)) {
		hydrateCriticalMovies();
	}

	try {
		const raw = localStorage.getItem(STORE_KEYS.history);
		if (!raw) return;
		const parsed = JSON.parse(raw) as ContinueWatchingItem[];
		if (!Array.isArray(parsed)) return;
		continueWatching.value = parsed
			.filter((item) => item.movieRef && item.title)
			.sort((a, b) => b.updatedAt - a.updatedAt)
			.slice(0, 10);
	} catch {
		continueWatching.value = [];
	}

	window.addEventListener("scroll", onWindowScroll, { passive: true });
});

onBeforeUnmount(() => {
	window.removeEventListener("scroll", onWindowScroll);
});

function formatDuration(seconds: number) {
	if (seconds <= 0) return "Just started";
	const mins = Math.floor(seconds / 60);
	const rest = seconds % 60;
	return `${mins}:${String(rest).padStart(2, "0")}`;
}

function clearContinueWatching() {
	continueWatching.value = [];
	if (import.meta.client) {
		localStorage.removeItem(STORE_KEYS.history);
	}
}

function toMoviePath(movieRef: string) {
	const movieId = revealId(movieRef);
	if (!movieId) return APP_PATHS.home;
	return APP_PATHS.movie(movieId);
}

const heroKicker = computed(() =>
	language.value === "en"
		? "Fast • SEO-Friendly • Responsive"
		: "Cepat • SEO-Friendly • Responsif",
);

const heroTitle = computed(() =>
	language.value === "en"
		? "Find your next drama in seconds."
		: "Temukan drama berikutnya dalam hitungan detik.",
);

const heroDescription = computed(() =>
	language.value === "en"
		? "Explore trending titles, latest episodes, and personalized picks with smooth streaming performance across phone, tablet, and desktop."
		: "Jelajahi judul trending, episode terbaru, dan rekomendasi personal dengan pengalaman streaming yang mulus di ponsel, tablet, dan desktop.",
);
</script>

<template>
  <UContainer class="space-y-10 px-2 py-8 sm:px-5 lg:py-12">
    <section id="search" class="hero-wrap rounded-2xl p-5 md:p-8 content-section">
      <div class="grid items-stretch gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div class="hero-main space-y-5">
          <p class="hero-kicker">{{ heroKicker }}</p>
          <h1 class="text-3xl leading-tight font-semibold text-highlighted md:text-5xl">
            {{ heroTitle }}
          </h1>
          <p class="max-w-xl text-sm text-toned md:text-base">
            {{ heroDescription }}
          </p>

          <div class="hero-search-row">
            <UInput
              v-model="searchText"
              icon="i-lucide-search"
              size="xl"
              :placeholder="language === 'en' ? 'Search movie title…' : 'Cari judul film…'"
              color="neutral"
              variant="outline"
              name="home-search"
              autocomplete="off"
              aria-label="Search movie"
            />
            <UButton
              color="primary"
              size="xl"
              icon="i-lucide-search"
              :to="APP_PATHS.browse('trending')"
            >
              {{ t("search") }}
            </UButton>
          </div>

          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="item in quickSearchKeywords"
              :key="item.id"
              color="neutral"
              variant="soft"
              size="xs"
              @click="chooseKeyword(item.title)"
            >
              {{ item.title }}
            </UButton>
          </div>
        </div>

        <div class="hero-spotlight">
          <NuxtLink
            v-for="movie in heroSpotlight"
            :key="movie.id"
            :to="APP_PATHS.movie(movie.id)"
            class="hero-spotlight-card"
          >
            <img
              :src="movie.cover"
              :alt="movie.title"
              width="320"
              height="480"
              loading="lazy"
              decoding="async"
              class="hero-spotlight-image"
            />
            <div class="hero-spotlight-overlay">
              <p class="line-clamp-1 text-sm font-semibold">{{ movie.title }}</p>
              <p class="line-clamp-1 text-xs opacity-90">{{ movie.chapterCount }} EP</p>
            </div>
          </NuxtLink>
        </div>
      </div>
    </section>

    <UAlert
      v-if="homeError"
      color="error"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="Movie service is temporarily unavailable"
      description="Please try again in a moment."
    />

    <section class="space-y-3 content-section">
      <div class="flex items-center justify-between">
        <h2 class="section-title">{{ debouncedSearch ? t("searchResults") : t("trending") }}</h2>
        <UBadge v-if="searchPending" color="neutral" variant="soft"
          >{{ language === "en" ? "Searching…" : "Mencari…" }}</UBadge
        >
      </div>
      <USkeleton v-if="homePending" class="h-40 w-full rounded-xl" />
      <div v-else-if="hasSearchResult" class="movie-grid">
        <MovieCard v-for="movie in displayList" :key="movie.id" :movie="movie" />
      </div>
      <UAlert
        v-else
        color="warning"
        variant="soft"
        icon="i-lucide-search-x"
        :title="t('noMovieFound')"
        :description="t('searchHint')"
      />
    </section>

    <section v-if="continueWatching.length > 0" class="space-y-3 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("continueWatching") }}</h2>
        <UButton color="neutral" variant="ghost" size="xs" @click="clearContinueWatching"
          >{{ language === "en" ? "Clear" : "Hapus" }}</UButton
        >
      </div>
      <div class="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <NuxtLink
          v-for="item in continueWatching"
          :key="`${item.movieRef}:${item.updatedAt}`"
          :to="toMoviePath(item.movieRef)"
          class="rounded-xl border border-default bg-default/80 p-3 transition hover:-translate-y-0.5"
        >
          <div class="flex gap-3">
            <img
              :src="item.cover"
              :alt="item.title"
              width="96"
              height="144"
              class="h-24 w-16 rounded-lg object-cover"
            />
            <div class="min-w-0 space-y-1">
              <p class="line-clamp-2 text-sm font-semibold text-highlighted">{{ item.title }}</p>
              <p class="line-clamp-1 text-xs text-muted">{{ item.episodeName }}</p>
              <p class="text-xs text-toned">Progress: {{ formatDuration(item.seconds) }}</p>
            </div>
          </div>
        </NuxtLink>
      </div>
    </section>

    <section id="trending" class="space-y-3 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("topTrending") }}</h2>
        <UButton :to="APP_PATHS.browse('trending')" size="xs" color="neutral" variant="soft"
          >{{ language === "en" ? "View All" : "Lihat Semua" }}</UButton
        >
      </div>
      <div class="movie-grid">
        <MovieCard v-for="movie in trendingMovies" :key="movie.id" :movie="movie" />
      </div>
    </section>

    <section id="latest" class="space-y-3 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("latestReleases") }}</h2>
        <UButton :to="APP_PATHS.browse('latest')" size="xs" color="neutral" variant="soft"
          >{{ language === "en" ? "View All" : "Lihat Semua" }}</UButton
        >
      </div>
      <div class="movie-grid">
        <MovieCard v-for="movie in latestMovies" :key="movie.id" :movie="movie" />
      </div>
    </section>

    <section id="for-you" class="space-y-3 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("forYou") }}</h2>
        <UButton :to="APP_PATHS.browse('foryou')" size="xs" color="neutral" variant="soft"
          >{{ language === "en" ? "View All" : "Lihat Semua" }}</UButton
        >
      </div>
      <div class="movie-grid">
        <MovieCard v-for="movie in sectionCards.forYou" :key="movie.id" :movie="movie" />
      </div>
    </section>

    <section class="space-y-3 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("randomPicks") }}</h2>
        <UButton :to="APP_PATHS.browse('randomdrama')" size="xs" color="neutral" variant="soft"
          >{{ language === "en" ? "View All" : "Lihat Semua" }}</UButton
        >
      </div>
      <div class="movie-grid">
        <MovieCard v-for="movie in sectionCards.randomDrama" :key="movie.id" :movie="movie" />
      </div>
    </section>

    <section class="space-y-3 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("dubIndo") }}</h2>
        <div class="flex items-center gap-2">
          <UButton
            :variant="activeDubindoTab === 'terpopuler' ? 'solid' : 'soft'"
            color="neutral"
            @click="activeDubindoTab = 'terpopuler'"
          >
            {{ language === "en" ? "Most Popular" : "Terpopuler" }}
          </UButton>
          <UButton
            :variant="activeDubindoTab === 'terbaru' ? 'solid' : 'soft'"
            color="neutral"
            @click="activeDubindoTab = 'terbaru'"
          >
            {{ language === "en" ? "Newest" : "Terbaru" }}
          </UButton>
        </div>
      </div>
      <div class="movie-grid">
        <MovieCard v-for="movie in dubindoList" :key="movie.id" :movie="movie" />
      </div>
    </section>

    <section class="space-y-3 pb-12 content-section">
      <div class="flex items-center justify-between gap-3">
        <h2 class="section-title">{{ t("vipCollection") }}</h2>
        <UButton :to="APP_PATHS.browse('vip')" size="xs" color="neutral" variant="soft"
          >{{ language === "en" ? "View All" : "Lihat Semua" }}</UButton
        >
      </div>
      <div class="movie-grid">
        <MovieCard v-for="movie in sectionCards.vip" :key="movie.id" :movie="movie" />
      </div>
    </section>
    <Transition name="fade">
      <UButton
        v-if="showBackToTop"
        icon="i-lucide-arrow-up"
        color="neutral"
        variant="solid"
        class="fixed right-5 bottom-5 z-40"
        aria-label="Back to top"
        @click="scrollToTop"
      >
        {{ t("backToTop") }}
      </UButton>
    </Transition>
  </UContainer>
</template>
