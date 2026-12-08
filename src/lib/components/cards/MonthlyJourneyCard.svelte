<script lang="ts">
	import AnimatedNumber from "../ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import { formatMonthShort, hoursOrMinutes } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
	let failed = new Set<number>();

	$: months = stats.heatmap.months;
	$: maxMonth = Math.max(1, ...months);
	$: peak = months.indexOf(Math.max(...months));
	$: peakTime = hoursOrMinutes(months[peak]);
	$: titles = stats.monthTitles ?? [];
</script>

<Scene id="monthly-card" title="Month by month" bg="var(--violet)" ink="var(--paper-rgb)" accent="var(--lime)">
	<span class="label lead fx-fade" style="--d:200ms">Biggest month</span>
	<h2 class="month font-headline">
		<span class="mask"><span style="--d:300ms">{FULL[peak]}</span></span>
	</h2>

	<!-- A wall calendar: each page is that month's most-watched title, flipping down in order. -->
	<ol class="wall">
		{#each months as minutes, m}
			{@const title = titles[m]}
			<li class="page" class:peak={m === peak} class:empty={!minutes} style="--d:{450 + m * 70}ms" title={title?.name}>
				<div class="art">
					{#if title && !failed.has(m)}
						<img src={proxied(title.imageUrl)} alt="" decoding="async" on:error={() => (failed = new Set([...failed, m]))} />
					{:else}
						<span class="blank font-headline">{formatMonthShort(m).charAt(0)}</span>
					{/if}
				</div>
				<span class="meter"><span style="width:{(minutes / maxMonth) * 100}%"></span></span>
				<span class="tag label">{formatMonthShort(m)}</span>
			</li>
		{/each}
	</ol>

	<p class="fact fx-up" style="--d:1350ms">
		<strong class="font-headline"><AnimatedNumber value={peakTime.value} duration={1400} /></strong>
		<span class="font-sub">{peakTime.unit} in {FULL[peak]}{titles[peak] ? `, mostly ${titles[peak]?.name}` : ""}</span>
	</p>
</Scene>

<style>
	.lead { color: var(--muted); }

	.month {
		font-size: min(6rem, calc((min(100vw, 39rem) - 3rem) / 5));
	}

	.wall {
		list-style: none;
		margin: 0.2rem 0 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 12px 6px;
		perspective: 800px;
	}

	.page {
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-width: 0;
		transform-origin: top center;
		animation: flip-down 0.7s var(--ease-out) both;
		animation-delay: var(--d);
	}

	@keyframes flip-down {
		from { opacity: 0; transform: rotateX(-95deg); }
	}

	.art {
		position: relative;
		aspect-ratio: 2 / 3;
		border-radius: 4px;
		overflow: hidden;
		background: rgb(var(--ink-rgb) / 0.12);
		box-shadow: 0 10px 22px -10px rgba(0, 0, 0, 0.6);
	}

	.art img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.empty .art {
		background: transparent;
		border: 1.5px dashed var(--line);
		box-shadow: none;
	}

	.blank {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 2rem;
		color: var(--line);
	}

	.peak .art { outline: 3px solid var(--accent); outline-offset: 2px; }

	.meter {
		height: 3px;
		background: var(--line);
		border-radius: 2px;
		overflow: hidden;
	}

	.meter span {
		display: block;
		height: 100%;
		background: var(--ink);
	}

	.peak .meter span { background: var(--accent); }

	.tag { color: var(--muted); letter-spacing: 0.04em; }

	.peak .tag { color: var(--accent); }

	.fact {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0.2rem 0 0;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.fact strong { font-size: clamp(2.4rem, 11vw, 3.4rem); line-height: 0.85; color: var(--accent); flex-shrink: 0; }

	.fact .font-sub { font-size: 1.25rem; color: var(--muted); }


	@media (prefers-reduced-motion: reduce) {
		.page { animation: none; }
	}
</style>
