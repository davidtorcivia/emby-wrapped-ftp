<script lang="ts">
	import { hoursOrMinutes, plural } from "$lib/utils/format";
	import { posterUrl } from "$lib/utils/images";
	import { page } from "$app/stores";
	import type { UserStats } from "$lib/server/stats";
	import ShareButton from "../ui/ShareButton.svelte";
	import MarqueeSign from "../ui/MarqueeSign.svelte";
	import PosterTapes from "../ui/PosterTapes.svelte";
	import AnimatedNumber from "../ui/AnimatedNumber.svelte";

	export let stats: UserStats;
	export let userImageUrl: string | null;

	$: watched = hoursOrMinutes(stats.totalMinutes);
	// The whole year's distinct posters (older caches lack the pool: fall back to the top lists).
	$: posters = (stats.posters?.length ? stats.posters.map((u) => posterUrl({ imageUrl: u })) : [...stats.topShows, ...stats.topMovies].map(posterUrl)).filter(Boolean);
	$: nameChars = Math.max(stats.username.length, 5);
</script>

<div class="card-base scene intro-card" id="intro-card">
	<div class="share-container">
		<ShareButton targetId="intro-card" fileName="emby-wrapped-intro.png" />
	</div>

	<div class="sign-slot"><MarqueeSign text={$page.data.serverName || "Emby"} subline="presents" /></div>

	<PosterTapes {posters} />

	<div class="card-content">
		<div class="starring fx-up" style="--d:450ms">
			{#if userImageUrl}
				<img class="avatar" src={userImageUrl} alt="" />
			{:else}
				<span class="avatar fallback font-headline">{stats.username.charAt(0)}</span>
			{/if}
			<span class="label">Starring</span>
		</div>

		<h1 class="name font-headline" style="--chars:{nameChars}">
			<span class="mask"><span style="--d:600ms">{stats.username}</span></span>
		</h1>

		<div class="year-row">
			<span class="mask in font-sub"><span style="--d:900ms">in</span></span>
			<span class="mask year font-headline"><span style="--d:980ms">{stats.year}</span></span>
		</div>

		<p class="label meta fx-fade" style="--d:1350ms">
			<AnimatedNumber value={watched.value} duration={1600} /> {watched.unit} watched
			<span class="dot">/</span>
			<AnimatedNumber value={stats.totalPlays} duration={1600} /> {plural(stats.totalPlays, "play")}
		</p>
	</div>
</div>

<style>
	.intro-card {
		--bg: var(--carbon);
		--ink-rgb: var(--paper-rgb);
		--accent: var(--vermilion);
	}

	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 60; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	/* The sign hangs just under the progress bar. */
	.sign-slot {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		margin: -2.6rem 0 1.25rem;
	}

	/* ---- title block ---- */
	.starring {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		color: var(--muted);
	}

	.avatar {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		object-fit: cover;
		border: 1.5px solid var(--accent);
	}

	.avatar.fallback {
		display: grid;
		place-items: center;
		background: var(--accent);
		color: var(--carbon);
		font-size: 1.1rem;
	}

	.name {
		margin: 0;
		/* Fit the handle to the column: condensed caps run ~0.5em per glyph. */
		font-size: min(8.5rem, calc((min(100vw, 39rem) - 3rem) / (var(--chars) * 0.5)));
		overflow-wrap: anywhere;
	}

	.year-row {
		display: flex;
		align-items: baseline;
		gap: 0.9rem;
		margin-top: -0.2rem;
	}

	.in {
		font-size: var(--t-sub);
		color: var(--muted);
	}

	.year {
		font-size: var(--t-hero);
		color: var(--accent);
		line-height: 0.8;
	}

	.meta {
		color: var(--muted);
		margin: 0.4rem 0 0;
	}

	.dot { margin: 0 0.5em; opacity: 0.6; }

	/* html2canvas drops the baseline-aligned year lower than the browser does. */
	:global(.snapshot-mode) .meta { margin-top: 2.25rem; }

	@media (min-width: 768px) {
		.intro-card { justify-content: flex-end; padding-bottom: 5.5rem; }
	}
</style>
