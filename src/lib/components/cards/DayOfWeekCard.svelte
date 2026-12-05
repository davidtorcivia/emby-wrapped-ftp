<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { formatDayShort, shortDuration } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	const FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
	$: days = stats.heatmap.days;
	$: maxDay = Math.max(1, ...days);
	$: peak = days.indexOf(Math.max(...days));

	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;
	$: art = backdrop === undefined ? stats.peakDayTitle?.backdropUrl : backdrop ?? undefined;
</script>

<Scene id="dayofweek-card" title="Your busiest day" bg="var(--tangerine)" ink="var(--carbon-rgb)" accent="var(--carbon)">
	<Backdrop slot="backdrop" src={art} height="38%" />

	<span class="label lead fx-fade" style="--d:200ms">Busiest day{stats.peakDayTitle ? `, mostly ${stats.peakDayTitle.name}` : ""}</span>
	<h2 class="day font-headline">
		<span class="mask"><span style="--d:300ms">{FULL[peak]}</span></span>
	</h2>

	<div class="chart">
		{#each days as minutes, d}
			<div class="col">
				<span class="value label fx-fade" style="--d:{700 + d * 60}ms">{minutes > 0 ? shortDuration(minutes) : ""}</span>
				<span class="track">
					<span
						class="bar fx-grow-y"
						class:peak={d === peak}
						style="height:{Math.max(2, (minutes / maxDay) * 100)}%; --d:{500 + d * 60}ms"
					></span>
				</span>
				<span class="name font-headline" class:peak={d === peak}>{formatDayShort(d).charAt(0)}</span>
			</div>
		{/each}
	</div>

	<p class="fact fx-up" style="--d:1200ms">
		<strong class="font-headline">{stats.weekendPercentage}%</strong>
		<span class="font-sub">of viewing happened on weekends</span>
	</p>
</Scene>

<style>
	.lead { color: var(--muted); }

	.day {
		font-size: min(7rem, calc((min(100vw, 39rem) - 3rem) / 5));
	}

	.chart {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 6px;
		margin-top: 0.4rem;
	}

	.col {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
	}

	.value { color: var(--muted); min-height: 1em; font-size: 0.6875rem; letter-spacing: 0.04em; text-transform: none; }

	.track {
		width: 100%;
		height: clamp(100px, calc(100dvh - 560px), 300px);
		display: flex;
		align-items: flex-end;
	}

	.bar {
		width: 100%;
		border-radius: 3px 3px 0 0;
		background: rgb(var(--ink-rgb) / 0.22);
	}

	.bar.peak { background: var(--ink); }

	.name {
		font-size: 1.6rem;
		line-height: 1;
		color: var(--muted);
	}

	.name.peak { color: var(--ink); }

	.fact {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0.2rem 0 0;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.fact strong { font-size: clamp(2.4rem, 11vw, 3.4rem); line-height: 0.85; }

	.fact .font-sub { font-size: 1.25rem; color: var(--muted); }
</style>
