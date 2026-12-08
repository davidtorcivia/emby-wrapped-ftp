<script lang="ts">
	import "../app.css";
	import { WRAPPED_TITLE, WRAPPED_YEAR } from "$lib/config";
	import { page } from "$app/stores";
	import AudioPlayer from "$lib/components/ui/AudioPlayer.svelte";

	export let data;

	$: serverName = $page.data.serverName || "Emby";
	$: publicUrl = ($page.data.publicUrl || data.publicUrl || "").replace(/\/$/, "");
	$: userStats = $page.data.stats;
	$: userProfile = $page.data.profile;

	$: ogTitle = userStats
		? `${userStats.username}'s ${userStats.year} Wrapped — ${serverName}`
		: `${WRAPPED_TITLE} · ${serverName}`;
	$: ogDescription = userStats
		? (() => {
			const hrs = Math.round(userStats.totalMinutes / 60).toLocaleString();
			const top = userStats.topShows?.[0]?.name || userStats.topMovies?.[0]?.name;
			const trait = userProfile?.personality?.name;
			const parts = [`${userStats.username} watched ${hrs} hours across ${userStats.totalPlays.toLocaleString()} plays in ${userStats.year}`];
			if (top) parts.push(`#1: ${top}`);
			if (trait) parts.push(trait);
			return `${parts.join(" · ")}.`;
		})()
		: `Community viewing statistics from ${serverName} in ${WRAPPED_YEAR}.`;
	$: ogImage = userStats
		? `${publicUrl}/api/og/${encodeURIComponent(userStats.userId)}`
		: `${publicUrl}/api/og`;
	$: ogUrl = userStats
		? `${publicUrl}/${encodeURIComponent(userStats.userId)}`
		: `${publicUrl}/`;
</script>

<svelte:head>
	<title>{ogTitle}</title>
	<meta name="description" content={ogDescription} />
	<meta property="og:title" content={ogTitle} />
	<meta property="og:description" content={ogDescription} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={ogUrl} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={ogTitle} />
	<meta name="twitter:description" content={ogDescription} />
	<meta name="twitter:image" content={ogImage} />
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
