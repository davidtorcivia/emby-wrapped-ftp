<script lang="ts">
	import "../app.css";
	import { WRAPPED_TITLE, WRAPPED_YEAR } from "$lib/config";
	import { page } from "$app/stores";
	import AudioPlayer from "$lib/components/ui/AudioPlayer.svelte";

	export let data;
</script>

<svelte:head>
	<title>{WRAPPED_TITLE} ◈ {$page.data.serverName}</title>
	<meta
		name="description"
		content={`Viewing statistics from ${$page.data.serverName} in ${WRAPPED_YEAR}.`}
	/>
	<meta property="og:title" content={`Emby Wrapped ${WRAPPED_YEAR}`} />
	<meta
		property="og:description"
		content={`${WRAPPED_YEAR} viewing statistics`}
	/>
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary_large_image" />
	{#if data.analyticsScript}
		{@html data.analyticsScript}
	{/if}
</svelte:head>

<div class="app">
	<AudioPlayer />
	<slot />
	<div class="film-grain" aria-hidden="true"></div>
</div>

<style>
	.app {
		min-height: 100vh;
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}
</style>
