<script setup lang="ts">
import { APP_PATHS } from "~/constants/paths";
import type { MovieSummary } from "~/types/movie";

const props = defineProps<{
	movie: MovieSummary;
}>();

const { language } = useUiLanguage();

const tags = computed(() => {
	if (language.value === "en" && props.movie.tagsEn.length > 0) {
		return props.movie.tagsEn.slice(0, 3);
	}

	return props.movie.tags.slice(0, 3);
});
</script>

<template>
  <NuxtLink :to="APP_PATHS.movie(props.movie.id)" class="movie-card group block">
    <div class="movie-poster-wrapper">
      <img
        :src="props.movie.cover"
        :alt="props.movie.title"
        width="320"
        height="480"
        loading="lazy"
        decoding="async"
        class="movie-poster"
      />
      <div class="movie-overlay">
        <span v-if="props.movie.chapterCount" class="movie-badge"
          >{{ props.movie.chapterCount }} EP</span
        >
        <span v-if="props.movie.hotCode" class="movie-badge movie-badge-hot"
          >{{ props.movie.hotCode }}</span
        >
      </div>
    </div>
    <div class="mt-3 space-y-2">
      <h3 class="line-clamp-1 text-xs font-semibold leading-4 text-highlighted sm:line-clamp-2 sm:text-sm sm:leading-5">
        {{ props.movie.title }}
      </h3>
      <p class="hidden line-clamp-2 text-xs text-muted sm:block">{{ props.movie.introduction }}</p>
      <div class="hidden flex-wrap gap-1.5 md:flex">
        <UBadge
          v-for="tag in tags"
          :key="tag"
          variant="soft"
          color="neutral"
          size="sm"
        >
          {{ tag }}
        </UBadge>
      </div>
    </div>
  </NuxtLink>
</template>
