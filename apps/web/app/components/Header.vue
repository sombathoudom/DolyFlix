<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";
import { APP_PATHS } from "~/constants/paths";

const route = useRoute();
const { language, setLanguage, t } = useUiLanguage();

const items = computed<NavigationMenuItem[]>(() => [
	{
		label: t("home"),
		to: APP_PATHS.home,
		active: route.path === APP_PATHS.home,
	},
	{
		label: t("trending"),
		to: APP_PATHS.browse("trending"),
		active: route.path.startsWith(APP_PATHS.browse("trending")),
	},
	{
		label: t("latest"),
		to: APP_PATHS.browse("latest"),
		active: route.path.startsWith(APP_PATHS.browse("latest")),
	},
	{
		label: t("forYou"),
		to: APP_PATHS.browse("foryou"),
		active: route.path.startsWith(APP_PATHS.browse("foryou")),
	},
]);
</script>

<template>
  <UHeader>
    <template #left>
      <NuxtLink
        :to="APP_PATHS.home"
        class="mr-2 text-xs font-semibold tracking-[0.18em] text-highlighted uppercase sm:mr-4 sm:text-sm sm:tracking-[0.25em]"
        >MOVIE HUB</NuxtLink
      >
      <UNavigationMenu :items="items" class="hidden lg:flex" />
    </template>

    <template #right>
      <div class="flex items-center gap-2">
        <UButton
          class="hidden sm:inline-flex"
          :variant="language === 'id' ? 'solid' : 'soft'"
          color="neutral"
          size="xs"
          aria-label="Use Indonesian"
          @click="setLanguage('id')"
        >
          ID
        </UButton>
        <UButton
          class="hidden sm:inline-flex"
          :variant="language === 'en' ? 'solid' : 'soft'"
          color="neutral"
          size="xs"
          aria-label="Use English"
          @click="setLanguage('en')"
        >
          EN
        </UButton>
        <UButton
          :to="APP_PATHS.searchAnchor"
          icon="i-lucide-search"
          size="sm"
          variant="subtle"
          class="sm:hidden"
          aria-label="Open search"
        />
        <UButton
          :to="APP_PATHS.searchAnchor"
          icon="i-lucide-search"
          size="sm"
          variant="subtle"
          class="hidden sm:inline-flex"
          >{{ t("search") }}</UButton
        >
      </div>
    </template>

    <template #body>
      <div class="mb-3 flex items-center gap-2 sm:hidden">
        <UButton
          :variant="language === 'id' ? 'solid' : 'soft'"
          color="neutral"
          size="xs"
          @click="setLanguage('id')"
        >
          ID
        </UButton>
        <UButton
          :variant="language === 'en' ? 'solid' : 'soft'"
          color="neutral"
          size="xs"
          @click="setLanguage('en')"
        >
          EN
        </UButton>
      </div>
      <UNavigationMenu :items="items" orientation="vertical" class="-mx-2.5" />
    </template>
  </UHeader>
</template>
