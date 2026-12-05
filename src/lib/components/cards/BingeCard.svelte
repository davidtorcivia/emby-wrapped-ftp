<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import { headlineChars, hoursMinutes } from "$lib/utils/format";
	import type { BingeSession } from "$lib/server/stats";

	export let binge: BingeSession;
	export let totalBinges: number;
	export let index = 0;

	$: start = new Date(binge.startTime);
	$: end = new Date(binge.endTime);
	$: day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
	$: time = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
	$: sameDay = start.toDateString() === end.toDateString();
	$: range = `${day(start)}, ${time(start)} → ${sameDay ? "" : `${day(end)}, `}${time(end)}`;
</script>

<Scene id="binge-card" {index} title="Longest sitting" bg="var(--rose)" ink="var(--carbon-rgb)" accent="var(--carbon)">
	<div class="count">
		<strong class="number font-headline">
			<span class="mask"><span style="--d:200ms">{binge.episodeCount}</span></span>
		</strong>
		<span class="font-serif unit fx-up" style="--d:450ms">episodes of</span>
	</div>

	<h2 class="show font-headline fit-headline" style="--chars:{headlineChars(binge.showName)}; --fit-max:5rem">
		<span class="mask"><span style="--d:550ms">{binge.showName}</span></span>
	</h2>

	<div class="tiles" aria-hidden="true" style="--cols:{binge.episodeCount > 20 ? 20 : 10}">
		{#each Array(binge.episodeCount) as _, i}
			<span class="tile" style="--d:{800 + i * 70}ms"></span>
		{/each}
	</div>

	<div class="when fx-fade" style="--d:1000ms">
		<span class="label">{range}</span>
		<span class="label">{hoursMinutes(binge.totalMinutes)} watched</span>
	</div>

	<p class="fact fx-up" style="--d:1250ms">
		<strong class="font-headline">{totalBinges}</strong>
		<span class="font-serif">days with 3+ episodes of one show</span>
	</p>
</Scene>

<style>
	.count {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
	}

	.number { font-size: var(--t-hero); line-height: 0.8; }

	.unit { font-size: clamp(1.8rem, 8vw, 2.8rem); }

	.tiles {
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		gap: 4px;
	}

	.tile {
		aspect-ratio: 16 / 9;
		border-radius: 2px;
		background: var(--ink);
		animation: tile-on 0.35s var(--ease-out) both;
		animation-delay: var(--d);
	}

	@keyframes tile-on {
		from { opacity: 0.15; transform: scale(0.7); }
	}

	.when {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.4rem 1rem;
		color: var(--muted);
	}

	.fact {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.fact strong { font-size: clamp(2.4rem, 11vw, 3.4rem); line-height: 0.85; }

	.fact .font-serif { font-size: 1.25rem; color: var(--muted); }

	@media (prefers-reduced-motion: reduce) {
		.tile { animation: none; }
	}
</style>
