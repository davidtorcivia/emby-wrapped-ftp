<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { formatHour } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	$: hours = stats.heatmap.hours;
	$: maxHour = Math.max(1, ...hours);
	$: peakStart = stats.peakHour;
	$: peakEnd = (stats.peakHour + 2) % 24;
	$: inPeak = (h: number) => (h - peakStart + 24) % 24 < 2;
	// "8–10 PM" when both ends share a meridiem, else "11 PM–1 AM".
	$: [startNum, startMer] = formatHour(peakStart).split(" ");
	$: [endNum, endMer] = formatHour(peakEnd).split(" ");
	$: windowText = startMer === endMer ? `${startNum}–${endNum} ${endMer}` : `${startNum} ${startMer}–${endNum} ${endMer}`;

	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;
	$: art = backdrop === undefined ? stats.peakHourTitle?.backdropUrl : backdrop ?? undefined;
</script>

<Scene id="clock-card" title="When you watch" bg="var(--midnight)" ink="var(--paper-rgb)" accent="var(--rose)">
	<Backdrop slot="backdrop" src={art} height="38%" />

	<span class="label lead fx-fade" style="--d:200ms">Peak viewing{stats.peakHourTitle ? `, mostly ${stats.peakHourTitle.name}` : ""}</span>
	<h2 class="window font-headline fit-headline" style="--chars:{Math.max(windowText.length, 6)}; --fit-max:8rem">
		<span class="mask"><span style="--d:300ms">{windowText}</span></span>
	</h2>

	<div class="chart" aria-label="Viewing by hour of day">
		{#each hours as minutes, h}
			<span class="col">
				<span
					class="bar fx-grow-y"
					class:peak={inPeak(h)}
					style="height:{Math.max(3, (minutes / maxHour) * 100)}%; --d:{500 + h * 35}ms"
				></span>
			</span>
		{/each}
	</div>
	<div class="axis label" aria-hidden="true">
		<span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>12a</span>
	</div>

	<p class="fact fx-up" style="--d:1400ms">
		<strong class="font-headline">{stats.lateNightPercentage}%</strong>
		<span class="font-sub">of viewing started after 10 PM</span>
	</p>
</Scene>

<style>
	.lead { color: var(--muted); }

	.window { color: var(--ink); white-space: nowrap; }

	.chart {
		height: clamp(100px, calc(100dvh - 560px), 300px);
		display: grid;
		grid-template-columns: repeat(24, 1fr);
		gap: 3px;
		align-items: end;
		margin-top: 0.6rem;
	}

	.col { height: 100%; display: flex; align-items: flex-end; }

	.bar {
		width: 100%;
		border-radius: 2px 2px 0 0;
		background: rgb(var(--ink-rgb) / 0.32);
	}

	.bar.peak { background: var(--accent); }

	.axis {
		display: flex;
		justify-content: space-between;
		color: var(--muted);
		margin-top: -0.6rem;
	}

	.fact {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0.4rem 0 0;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.fact strong { font-size: clamp(2.4rem, 11vw, 3.4rem); line-height: 0.85; color: var(--accent); }

	.fact .font-sub { font-size: 1.25rem; color: var(--muted); }
</style>
