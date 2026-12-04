<script lang="ts">
	import "../app.css";
	import { WRAPPED_TITLE, WRAPPED_YEAR, WRAPPED_SERVER_NAME } from "$lib/config";
	import AudioPlayer from "$lib/components/ui/AudioPlayer.svelte";

	export let data;
</script>

<svelte:head>
	<title>{WRAPPED_TITLE} ◈ {WRAPPED_SERVER_NAME}</title>
	<meta
		name="description"
		content={`Your ${WRAPPED_YEAR} viewing year, rewatched. Discover your personal media statistics from ${WRAPPED_SERVER_NAME}.`}
	/>
	<meta property="og:title" content={`Emby Wrapped ${WRAPPED_YEAR}`} />
	<meta
		property="og:description"
		content={`Your ${WRAPPED_YEAR} viewing year, rewatched.`}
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
</div>

<style>
	.app {
		min-height: 100vh;
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}
</style>
