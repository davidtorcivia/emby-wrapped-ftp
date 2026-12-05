<script lang="ts">
	import { hoursOrMinutes, plural } from "$lib/utils/format";
	import { posterUrl } from "$lib/utils/images";
	import { WRAPPED_SERVER_NAME } from "$lib/config";
	import type { UserStats } from "$lib/server/stats";
	import ShareButton from "../ui/ShareButton.svelte";

	export let stats: UserStats;
	export let userImageUrl: string | null;
	export let index = 1;

	$: watched = hoursOrMinutes(stats.totalMinutes);
	$: posters = [...stats.topShows.slice(0, 5), ...stats.topMovies.slice(0, 5)]
		.map(posterUrl)
		.filter(Boolean);
	// Enough frames to span the screen, then doubled so the loop is seamless.
	$: frames = posters.length ? Array.from({ length: Math.max(10, posters.length) }, (_, i) => posters[i % posters.length]) : [];
	$: nameChars = Math.max(stats.username.length, 5);
</script>

<div class="card-base scene intro-card" id="intro-card" data-index={index}>
	<div class="share-container">
		<ShareButton targetId="intro-card" fileName="emby-wrapped-intro.png" />
	</div>

	<div class="scene-kicker label">
		<span>{WRAPPED_SERVER_NAME} presents</span>
	</div>

	{#if frames.length}
		<div class="ribbon fx-fade" style="--d:200ms" aria-hidden="true">
			<div class="strip">
				{#each [...frames, ...frames] as src}
					<div class="frame"><img {src} alt="" loading="eager" /></div>
				{/each}
			</div>
		</div>
	{/if}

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
			<span class="mask in font-serif"><span style="--d:900ms">in</span></span>
			<span class="mask year font-headline"><span style="--d:980ms">{stats.year}</span></span>
		</div>

		<p class="label meta fx-fade" style="--d:1350ms">
			{watched.value.toLocaleString()} {watched.unit} watched
			<span class="dot">/</span>
			{stats.totalPlays.toLocaleString()} {plural(stats.totalPlays, "play")}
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

	/* ---- filmstrip ribbon ---- */
	.ribbon {
		position: absolute;
		top: 17%;
		left: -25%;
		width: 150%;
		transform: rotate(-7deg);
		z-index: 1;
		pointer-events: none;
	}

	.strip {
		display: flex;
		width: max-content;
		gap: 10px;
		padding: 22px 10px;
		background:
			radial-gradient(circle, var(--bg) 0 3.5px, transparent 4px) 0 7px / 18px 18px repeat-x,
			radial-gradient(circle, var(--bg) 0 3.5px, transparent 4px) 0 calc(100% - 7px) / 18px 18px repeat-x,
			#1c1a21;
		animation: fx-marquee 60s linear infinite;
	}

	.frame {
		width: clamp(92px, 24vw, 150px);
		aspect-ratio: 2 / 3;
		overflow: hidden;
		border-radius: 3px;
		background: #2a2730;
	}

	.frame img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: saturate(0.9) contrast(1.05);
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

	@media (max-height: 720px) {
		.ribbon { top: 12%; }
		.frame { width: 78px; }
		.strip { padding: 18px 8px; }
	}

	@media (min-width: 768px) {
		.intro-card { justify-content: flex-end; padding-bottom: 5.5rem; }
		.ribbon { top: 9%; transform: rotate(-3deg); }
		.frame { width: clamp(110px, 11vw, 150px); }
	}
</style>
