<script setup lang="ts">
import { API_PATHS, APP_PATHS } from "~/constants/paths";
import type { MovieFeedPayload, MovieSummary } from "~/types/movie";

const route = useRoute();
const section = computed(() => String(route.params.section ?? "trending"));
const { language, t } = useUiLanguage();

const validSections = new Set([
	"trending",
	"latest",
	"foryou",
	"vip",
	"randomdrama",
]);
if (!validSections.has(section.value)) {
	throw createError({ statusCode: 404, statusMessage: "Section not found" });
}

const allItems = ref<MovieSummary[]>([]);
const page = ref(1);
const hasMore = ref(true);
const loadingMore = ref(false);
const sentinel = useTemplateRef<HTMLDivElement>("sentinel");
let observer: IntersectionObserver | null = null;

const titleMap = computed(() => {
	if (language.value === "en") {
		return {
			trending: t("topTrending"),
			latest: t("latestReleases"),
			foryou: t("forYou"),
			vip: t("vipCollection"),
			randomdrama: t("randomPicks"),
		};
	}

	return {
		trending: "Top Trending",
		latest: "Rilis Terbaru",
		foryou: "Untuk Kamu",
		vip: "Koleksi VIP",
		randomdrama: "Pilihan Acak",
	};
});

const pageTitle = computed(
	() =>
		titleMap.value[section.value as keyof typeof titleMap.value] ??
		t("topTrending"),
);

async function loadFeed(reset = false) {
	if (loadingMore.value) return;
	if (!hasMore.value && !reset) return;

	loadingMore.value = true;
	try {
		if (reset) {
			page.value = 1;
			hasMore.value = true;
			allItems.value = [];
		}

		const payload = await $fetch<MovieFeedPayload>(
			API_PATHS.feed(section.value),
			{
				query: {
					page: page.value,
					size: 20,
					lang: language.value,
				},
			},
		);

		allItems.value = reset
			? payload.items
			: [...allItems.value, ...payload.items];
		hasMore.value = payload.hasMore;
		page.value += 1;
	} finally {
		loadingMore.value = false;
	}
}

watch([section, language], async () => {
	await loadFeed(true);
});

onMounted(async () => {
	await loadFeed(true);

	observer = new IntersectionObserver(
		(entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				loadFeed();
			}
		},
		{ rootMargin: "320px" },
	);

	if (sentinel.value && observer) {
		observer.observe(sentinel.value);
	}
});

onBeforeUnmount(() => {
	observer?.disconnect();
});

useSeoMeta({
	title: () => `${pageTitle.value} - Movie Hub`,
	description: () => `${pageTitle.value} movies with infinite scroll`,
});
</script>

<template>
  <UContainer class="space-y-6 px-2 py-6 sm:px-5 lg:py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="section-title">{{ pageTitle }}</h1>
      <div class="flex items-center gap-2">
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-refresh-cw"
          :loading="loadingMore"
          @click="loadFeed(true)"
        >
          {{ language === "en" ? "Refresh" : "Muat Ulang" }}
        </UButton>
        <UButton :to="APP_PATHS.home" variant="soft" color="neutral" icon="i-lucide-home">{{ t("home") }}</UButton>
      </div>
    </div>

    <div class="movie-grid">
      <MovieCard v-for="movie in allItems" :key="movie.id" :movie="movie" />
    </div>

    <div ref="sentinel" class="h-8 w-full" />

    <div class="flex flex-col items-center justify-center gap-3 pb-10">
      <UBadge v-if="loadingMore" color="neutral" variant="soft"
        >{{ language === "en" ? "Loading more…" : "Memuat lebih banyak…" }}</UBadge
      >
      <UButton
        v-if="!loadingMore && hasMore"
        color="neutral"
        variant="soft"
        size="sm"
        icon="i-lucide-chevrons-down"
        @click="loadFeed()"
      >
        {{ language === "en" ? "Load More" : "Muat Lagi" }}
      </UButton>
      <UBadge v-else-if="!hasMore" color="neutral" variant="outline"
        >{{ language === "en" ? "No more movies" : "Tidak ada film lagi" }}</UBadge
      >
    </div>
  </UContainer>
</template>
