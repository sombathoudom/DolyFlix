<script setup lang="ts">
import { API_PATHS, APP_PATHS } from "~/constants/paths";
import type {
	EpisodeListItem,
	EpisodeStreamPayload,
	MovieSummary,
} from "~/types/movie";
import { obfuscateId, STORE_KEYS } from "~/utils/opaque";

const route = useRoute();
const bookId = computed(() => String(route.params.bookId ?? ""));
const { language, t } = useUiLanguage();

const {
	data: movie,
	pending: moviePending,
	error: movieError,
} = await useFetch<MovieSummary>(() => API_PATHS.detail(bookId.value), {
	server: true,
	query: {
		lang: language,
	},
	watch: [language],
});

const episodesOpen = ref(false);
const selectedEpisodeId = ref<string | null>(null);
const selectedQuality = ref<number | null>(null);
const visibleEpisodes = ref(30);

const {
	data: episodes,
	pending: episodePending,
	error: episodeError,
	execute: loadEpisodes,
} = await useAsyncData<EpisodeListItem[]>(
	() => `episodes-${bookId.value}-${language.value}`,
	() =>
		$fetch(API_PATHS.episodeList(bookId.value), {
			query: {
				lang: language.value,
			},
		}),
	{
		default: () => [],
		immediate: false,
		watch: [language],
	},
);

useSeoMeta({
	title: () => `${movie.value?.title ?? "Movie"} - Episode Detail`,
	description: () => movie.value?.introduction ?? "Movie detail and episodes",
	ogTitle: () => movie.value?.title ?? "Movie detail",
	ogDescription: () =>
		movie.value?.introduction ?? "Watch episodes and discover trending movies",
	twitterCard: "summary_large_image",
});

const selectedEpisode = computed(() => {
	if (!selectedEpisodeId.value) return episodes.value[0] ?? null;
	return (
		episodes.value.find((episode) => episode.id === selectedEpisodeId.value) ??
		null
	);
});

const displayedEpisodes = computed(() =>
	episodes.value.slice(0, visibleEpisodes.value),
);

const displayTags = computed(() => {
	if (!movie.value) return [];
	if (language.value === "en" && movie.value.tagsEn.length > 0) {
		return movie.value.tagsEn;
	}

	return movie.value.tags;
});

const stream = ref<EpisodeStreamPayload | null>(null);
const streamPending = ref(false);

const playerQualities = computed(() => {
	if (!stream.value) return [];
	return [
		{
			html: `${stream.value.quality}p`,
			url: stream.value.streamUrl,
			default: true,
		},
	];
});

const playbackStartAt = computed(() => {
	if (!import.meta.client) return 0;
	if (!bookId.value || !selectedEpisode.value) return 0;
	const movieRef = obfuscateId(bookId.value);
	const episodeRef = obfuscateId(selectedEpisode.value.id);
	const key = STORE_KEYS.progress(movieRef, episodeRef);
	const raw = localStorage.getItem(key);
	const seconds = Number(raw);
	if (!Number.isFinite(seconds) || seconds <= 0) return 0;
	return seconds;
});

const playerSource = computed(() => stream.value?.streamUrl ?? "");
const playerKey = computed(
	() =>
		`${selectedEpisode.value?.id ?? "none"}-${stream.value?.quality ?? "auto"}`,
);

function saveProgress(currentTime: number) {
	if (!bookId.value || !selectedEpisode.value) return;
	const movieRef = obfuscateId(bookId.value);
	const episodeRef = obfuscateId(selectedEpisode.value.id);
	const key = STORE_KEYS.progress(movieRef, episodeRef);
	localStorage.setItem(key, String(Math.floor(currentTime)));

	let history: Array<Record<string, unknown>> = [];
	try {
		const existing = localStorage.getItem(STORE_KEYS.history);
		history = existing
			? (JSON.parse(existing) as Array<Record<string, unknown>>)
			: [];
	} catch {
		history = [];
	}
	const currentEntry = {
		movieRef,
		title: movie.value?.title ?? "Unknown",
		cover: movie.value?.cover ?? "",
		episodeName: selectedEpisode.value.name,
		seconds: Math.floor(currentTime),
		updatedAt: Date.now(),
	};

	const next = [
		currentEntry,
		...history.filter((item) => String(item.movieRef ?? "") !== movieRef),
	].slice(0, 20);

	localStorage.setItem(STORE_KEYS.history, JSON.stringify(next));
}

async function handleLoadEpisodes() {
	episodesOpen.value = true;
	if (episodes.value.length > 0 || episodePending.value) return;
	await loadEpisodes();
	if (episodes.value.length > 0) {
		selectedEpisodeId.value = episodes.value[0]?.id ?? null;
		await fetchEpisodeStream(episodes.value[0]?.id ?? null);
		visibleEpisodes.value = 30;
	}
}

function selectEpisode(episodeId: string) {
	selectedEpisodeId.value = episodeId;
	fetchEpisodeStream(episodeId);
}

async function fetchEpisodeStream(episodeId: string | null) {
	if (!episodeId) {
		stream.value = null;
		return;
	}

	streamPending.value = true;
	try {
		stream.value = await $fetch<EpisodeStreamPayload>(
			API_PATHS.stream(bookId.value, episodeId),
			{
				query: { lang: language.value },
			},
		);
		selectedQuality.value = stream.value.quality;
	} catch {
		stream.value = null;
	} finally {
		streamPending.value = false;
	}
}

function loadMoreEpisodes() {
	visibleEpisodes.value += 30;
}

const loadMoreLabel = computed(() =>
	language.value === "en" ? "Load 30 more episodes" : "Muat 30 episode lagi",
);

watch(selectedEpisode, () => {
	if (!selectedEpisode.value) {
		stream.value = null;
	}
});

watch(language, async () => {
	if (selectedEpisodeId.value) {
		await fetchEpisodeStream(selectedEpisodeId.value);
	}
});
</script>

<template>
  <UContainer class="space-y-8 py-8 lg:py-12">
    <UButton :to="APP_PATHS.home" icon="i-lucide-arrow-left" variant="ghost" color="neutral">{{ t("backToHome") }}</UButton>

    <UAlert
      v-if="movieError"
      color="error"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="Failed to load movie"
      description="Please refresh the page and try again."
    />

    <section class="grid gap-6 lg:grid-cols-[260px_1fr]">
      <USkeleton v-if="moviePending" class="h-[360px] w-full rounded-2xl" />
      <img
        v-else
        :src="movie?.cover"
        :alt="movie?.title"
        class="h-[360px] w-full rounded-2xl object-cover"
      />

      <div class="space-y-4">
        <USkeleton v-if="moviePending" class="h-8 w-2/3" />
        <h1 v-else class="text-3xl font-semibold text-highlighted">
          {{ movie?.title }}
        </h1>

        <p class="text-sm leading-6 text-toned">
          {{ movie?.introduction }}
        </p>

        <div class="flex flex-wrap gap-2">
          <UBadge v-for="tag in displayTags" :key="tag" color="neutral" variant="soft">
            {{ tag }}
          </UBadge>
        </div>

        <div class="flex flex-wrap gap-3 text-sm text-muted">
	          <span>{{ t("episodes") }}: {{ movie?.chapterCount }}</span>
	          <span v-if="movie?.hotCode">Hot: {{ movie.hotCode }}</span>
	          <span v-if="movie?.playCount">Views: {{ movie.playCount }}</span>
        </div>

        <UButton
          icon="i-lucide-film"
          color="primary"
          :loading="episodePending"
          @click="handleLoadEpisodes"
        >
          {{ t("loadAllEpisodes") }}
        </UButton>
      </div>
    </section>

    <section v-if="episodesOpen" class="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold text-highlighted">{{ t("videoPlayer") }}</h2>
            <UBadge v-if="stream" variant="soft" color="neutral">{{ stream.quality }}p</UBadge>
          </div>
        </template>

        <UAlert
          v-if="episodeError"
          color="error"
          variant="soft"
          icon="i-lucide-triangle-alert"
          title="Failed to load episodes"
          description="Try again in a few moments."
        />

        <div v-else-if="episodePending || streamPending" class="space-y-3">
          <USkeleton class="h-[360px] w-full rounded-xl" />
          <USkeleton class="h-5 w-1/3" />
        </div>

        <div v-else-if="selectedEpisode && stream" class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="min-w-0 break-words text-sm font-medium text-highlighted">{{ selectedEpisode.name }}</p>
            <UBadge color="neutral" variant="soft">{{ stream.quality }}p</UBadge>
          </div>
          <MoviePlayer
            :key="playerKey"
            :source="playerSource"
            :poster="selectedEpisode.poster"
            :title="selectedEpisode.name"
            :qualities="playerQualities"
            :start-at="playbackStartAt"
            @timeupdate="saveProgress"
          />
          <p class="text-sm text-muted">
            {{ selectedEpisode.name }}
          </p>
        </div>

        <UAlert
          v-else
          color="warning"
          variant="soft"
          icon="i-lucide-info"
          title="No playable source available"
          description="This episode may require special access."
        />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">{{ t("episodes") }}</h2>
        </template>

        <div class="max-h-[460px] space-y-2 overflow-y-auto pr-1">
          <UButton
            v-for="episode in displayedEpisodes"
            :key="episode.id"
            block
            color="neutral"
            :variant="selectedEpisode?.id === episode.id ? 'solid' : 'soft'"
            class="justify-between"
            @click="selectEpisode(episode.id)"
          >
            <span class="truncate">{{ episode.name }}</span>
            <UBadge v-if="episode.isLocked" color="warning" variant="subtle" size="xs">VIP</UBadge>
          </UButton>
          <UButton
            v-if="displayedEpisodes.length < episodes.length"
            block
            color="neutral"
            variant="ghost"
            icon="i-lucide-chevrons-down"
            @click="loadMoreEpisodes"
          >
            {{ loadMoreLabel }}
          </UButton>
        </div>
      </UCard>
    </section>
  </UContainer>
</template>
