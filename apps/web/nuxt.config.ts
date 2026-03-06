import "@nuxt-ts-movie/env/web";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
	compatibilityDate: "latest",
	devtools: { enabled: true },
	modules: ["@nuxt/ui"],
	css: ["~/assets/css/main.css"],
	app: {
		head: {
			titleTemplate: "%s | Movie Hub",
			meta: [
				{ name: "viewport", content: "width=device-width, initial-scale=1" },
			],
			link: [{ rel: "icon", type: "image/x-icon", href: "/favicon.ico" }],
		},
	},
	runtimeConfig: {
		dramaboxBaseUrl:
			process.env.DRAMABOX_BASE_URL ?? "https://dramabox.sansekai.my.id",
		dramaboxTimeoutMs: Number(process.env.DRAMABOX_TIMEOUT_MS ?? "10000"),
		public: {
			siteUrl: process.env.NUXT_PUBLIC_SITE_URL ?? "http://localhost:3001",
		},
	},
	routeRules: {
		"/api/movies/**": {
			headers: {
				"Cache-Control": "s-maxage=60, stale-while-revalidate=180",
			},
		},
		"/api/movies/allepisode/**": {
			headers: {
				"Cache-Control": "s-maxage=90, stale-while-revalidate=300",
			},
		},
	},
	nitro: {
		compressPublicAssets: true,
	},
	devServer: {
		port: 3001,
	},
});
