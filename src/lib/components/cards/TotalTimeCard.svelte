<script lang="ts">
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import { formatDuration, hoursOrMinutes, plural } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;
	export let index = 0;

	$: watched = hoursOrMinutes(stats.totalMinutes);
	$: span = formatDuration(stats.totalMinutes);
	$: yearShare = (stats.totalMinutes / (365 * 1440)) * 100;
	// One square per 1% of the year; any viewing at all lights at least one.
	$: litCells = stats.totalMinutes > 0 ? Math.max(1, Math.round(yearShare)) : 0;
	$: counts = [
		{ value: stats.moviesWatched, label: plural(stats.moviesWatched, "movie") },
		{ value: stats.episodesWatched, label: plural(stats.episodesWatched, "episode") },
		{ value: stats.uniqueShows, label: plural(stats.uniqueShows, "show") },
	];
</script>

<Scene id="total-time-card" {index} title="Time watched" bg="var(--vermilion)" ink="var(--carbon-rgb)" accent="var(--carbon)">
	<div class="figure">
		<strong class="number font-headline">
			<span class="mask"><span style="--d:200ms"><AnimatedNumber value={watched.value} duration={1400} /></span></span>
		</strong>
		<span class="unit font-serif fx-up" style="--d:500ms">{watched.unit}</span>
	</div>

	{#if span.days > 0}
		<p class="span label fx-fade" style="--d:700ms">
			= {span.days} {plural(span.days, "day")}{span.hours ? `, ${span.hours} ${plural(span.hours, "hour")}` : ""}
		</p>
	{/if}

	<div class="year fx-fade" style="--d:800ms">
		<div class="grid" aria-hidden="true">
			{#each Array(100) as _, i}
				<span class="cell" class:lit={i < litCells} style="--i:{i}"></span>
			{/each}
		</div>
		<span class="label">
			{yearShare >= 0.1 ? yearShare.toFixed(1) : "<0.1"}% of {stats.year}, one square = 1%
		</span>
	</div>

	<div class="counts">
		{#each counts as count, i}
			<div class="fx-up" style="--d:{1000 + i * 100}ms">
				<strong class="font-headline">{count.value.toLocaleString()}</strong>
				<span class="label">{count.label}</span>
			</div>
		{/each}
	</div>

	{#if stats.liveTvMinutes >= 60}
		<p class="live label fx-fade" style="--d:1400ms">
			+ {Math.round(stats.liveTvMinutes / 60).toLocaleString()} hours of live TV
		</p>
	{/if}
</Scene>

<style>
	.figure {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		flex-wrap: wrap;
	}

	.number {
		font-size: var(--t-hero);
		line-height: 0.8;
	}

	.number :global(.animated-number) { font-family: inherit; }

	.unit { font-size: clamp(2.2rem, 10vw, 3.6rem); }

	.span { color: var(--muted); margin: -0.3rem 0 0; }

	.year {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		color: var(--muted);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(20, 1fr);
		gap: 3px;
	}

	.cell {
		aspect-ratio: 1;
		border-radius: 2px;
		background: var(--line);
	}

	.cell.lit {
		background: var(--ink);
		animation: fx-pop 0.5s var(--ease-out) both;
		animation-delay: calc(900ms + var(--i) * 60ms);
	}

	.counts {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.counts div { display: flex; flex-direction: column; gap: 0.3rem; }

	.counts strong { font-size: clamp(2.2rem, 10vw, 3.2rem); line-height: 0.85; }

	.counts .label { color: var(--muted); }

	.live { margin: 0; }

	@media (prefers-reduced-motion: reduce) {
		.cell.lit { animation: none; }
	}
</style>
