<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import { formatMonthShort, hoursOrMinutes } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;
	export let index = 0;

	const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
	$: months = stats.heatmap.months;
	$: maxMonth = Math.max(1, ...months);
	$: peak = months.indexOf(Math.max(...months));
	$: peakTime = hoursOrMinutes(months[peak]);
</script>

<Scene id="monthly-card" {index} title="Month by month" bg="var(--violet)" ink="var(--paper-rgb)" accent="var(--lime)">
	<span class="label lead fx-fade" style="--d:200ms">Biggest month</span>
	<h2 class="month font-headline">
		<span class="mask"><span style="--d:300ms">{FULL[peak]}</span></span>
	</h2>

	<div class="chart">
		{#each months as minutes, m}
			<div class="col">
				<span class="track">
					<span
						class="bar fx-grow-y"
						class:peak={m === peak}
						style="height:{Math.max(2, (minutes / maxMonth) * 100)}%; --d:{450 + m * 55}ms"
					></span>
				</span>
				<span class="name label" class:peak={m === peak}>{formatMonthShort(m).charAt(0)}</span>
			</div>
		{/each}
	</div>

	<p class="fact fx-up" style="--d:1250ms">
		<strong class="font-headline">{peakTime.value.toLocaleString()}</strong>
		<span class="font-serif">{peakTime.unit} in {FULL[peak]}</span>
	</p>
</Scene>

<style>
	.lead { color: var(--muted); }

	.month {
		font-size: min(7rem, calc((min(100vw, 39rem) - 3rem) / 5));
	}

	.chart {
		display: grid;
		grid-template-columns: repeat(12, 1fr);
		gap: 4px;
		margin-top: 0.4rem;
	}

	.col {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
	}

	.track {
		width: 100%;
		height: clamp(100px, calc(100dvh - 560px), 300px);
		display: flex;
		align-items: flex-end;
	}

	.bar {
		width: 100%;
		border-radius: 3px 3px 0 0;
		background: rgb(var(--ink-rgb) / 0.3);
	}

	.bar.peak { background: var(--accent); }

	.name { color: var(--muted); letter-spacing: 0; }
	.name.peak { color: var(--accent); }

	.fact {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0.2rem 0 0;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.fact strong { font-size: clamp(2.4rem, 11vw, 3.4rem); line-height: 0.85; color: var(--accent); }

	.fact .font-serif { font-size: 1.25rem; color: var(--muted); }
</style>
