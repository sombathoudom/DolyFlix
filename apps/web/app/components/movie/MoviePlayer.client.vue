<script setup lang="ts">
import Artplayer from "artplayer";

type PlayerQuality = {
	label: string;
	url: string;
	default?: boolean;
};

const props = defineProps<{
	source: string;
	poster?: string;
	title?: string;
	qualities?: PlayerQuality[];
	startAt?: number;
}>();

const emit = defineEmits<{
	timeupdate: [seconds: number];
	ready: [];
}>();

const container = useTemplateRef<HTMLDivElement>("container");
let player: Artplayer | null = null;
let reportTimer: ReturnType<typeof setInterval> | null = null;

function cleanup() {
	if (reportTimer) {
		clearInterval(reportTimer);
		reportTimer = null;
	}

	if (player) {
		player.destroy(false);
		player = null;
	}
}

function buildPlayer() {
	if (!container.value || !props.source) return;

	cleanup();

	player = new Artplayer({
		container: container.value,
		url: props.source,
		poster: props.poster,
		title: props.title,
		autoplay: false,
		autoMini: false,
		hotkey: true,
		pip: false,
		screenshot: false,
		airplay: false,
		setting: true,
		flip: false,
		playbackRate: true,
		aspectRatio: true,
		fullscreen: true,
		fullscreenWeb: true,
		miniProgressBar: true,
		mutex: true,
		fastForward: true,
		theme: "#176a56",
		moreVideoAttr: {
			controlsList: "nodownload noplaybackrate",
			disablePictureInPicture: "true",
		},
		contextmenu: [],
		quality: props.qualities,
	});

	player.on("ready", () => {
		if (props.startAt && props.startAt > 0) {
			player!.currentTime = props.startAt;
		}
		emit("ready");
	});

	reportTimer = setInterval(() => {
		if (!player || !Number.isFinite(player.currentTime)) return;
		emit("timeupdate", Math.floor(player.currentTime));
	}, 2000);
}

onMounted(() => {
	buildPlayer();
});

watch(
	() => [props.source, props.poster, JSON.stringify(props.qualities ?? [])],
	() => {
		buildPlayer();
	},
);

onBeforeUnmount(() => {
	cleanup();
});
</script>

<template>
  <div ref="container" class="movie-player-shell" @contextmenu.prevent />
</template>
