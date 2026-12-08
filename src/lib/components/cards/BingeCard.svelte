<script lang="ts">
	import AnimatedNumber from "../ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { headlineChars, hoursMinutes } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import type { BingeSession } from "$lib/server/stats";

	export let binge: BingeSession;
	export let totalBinges: number;
	export let timeZone: string | undefined = undefined;

	let failed = new Set<number>();

	$: tzOpt = timeZone ? { timeZone } : {};
	$: start = new Date(binge.startTime);
	$: end = new Date(binge.endTime);
	$: dayKey = (d: Date) => d.toLocaleDateString("en-CA", tzOpt);
	$: day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...tzOpt });
	$: time = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", ...tzOpt });
	$: sameDay = dayKey(start) === dayKey(end);
	$: range = `${day(start)}, ${time(start)} → ${sameDay ? "" : `${day(end)}, `}${time(end)}`;
	$: cols = binge.episodeCount <= 4 ? binge.episodeCount : binge.episodeCount <= 12 ? 4 : binge.episodeCount <= 20 ? 5 : 6;
	// Each episode "plays" in turn: its progress bar runs, then its still comes up.
	$: step = Math.min(110, 1300 / binge.episodeCount);

	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;
	$: art = backdrop === undefined ? binge.backdropUrl : backdrop ?? undefined;
</script>

<Scene id="binge-card" title="Your longest binge" bg="var(--rose)" ink="var(--carbon-rgb)" accent="var(--carbon)">
	<Backdrop slot="backdrop" src={art} height="48%" />

	<div class="count">
		<strong class="number font-headline">
			<span class="mask"><span style="--d:200ms">{binge.episodeCount}</span></span>
		</strong>
		<span class="font-sub unit fx-up" style="--d:450ms">episodes of</span>
	</div>

	<h2 class="show font-headline fit-headline" style="--chars:{headlineChars(binge.showName)}; --fit-max:5rem">
		<span class="mask"><span style="--d:550ms">{binge.showName}</span></span>
	</h2>

	<div class="reel" style="--cols:{cols}; --cols-short:{Math.min(binge.episodeCount, cols + 2)}" aria-hidden="true">
		{#each Array(binge.episodeCount) as _, i}
			{@const still = binge.stills[i]}
			<div class="ep" style="--d:{800 + i * step}ms">
				{#if still && !failed.has(i)}
					<img src={proxied(still)} alt="" decoding="async" on:error={() => (failed = new Set([...failed, i]))} />
				{:else}
					<span class="ep-no font-headline">{i + 1}</span>
				{/if}
				<span class="progress"></span>
			</div>
		{/each}
	</div>

	<div class="when fx-fade" style="--d:1000ms">
		<span class="label">{range}</span>
		<span class="label">{hoursMinutes(binge.totalMinutes)} watched</span>
	</div>

	<p class="fact fx-up" style="--d:1250ms">
		<strong class="font-headline"><AnimatedNumber value={totalBinges} duration={1400} /></strong>
		<span class="font-sub">days with 3+ episodes of one show</span>
	</p>
</Scene>

<style>
	.count {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
	}

	.number { font-size: var(--t-hero); line-height: 0.8; }

	.unit { font-size: clamp(1.8rem, 8vw, 2.6rem); }

	.reel {
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		gap: 5px;
	}

	.ep {
		position: relative;
		aspect-ratio: 16 / 9;
		border-radius: 3px;
		overflow: hidden;
		background: var(--ink);
		animation: ep-on 0.45s var(--ease-out) both;
		animation-delay: var(--d);
	}

	.ep img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.ep-no {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--bg);
		font-size: 1.3rem;
	}

	/* The "watched" bar along the bottom of each still, as in a player's episode list. */
	.progress {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4px;
		background: var(--bg);
		transform-origin: left;
		animation: fx-grow 0.5s var(--ease-out) both;
		animation-delay: var(--d);
	}

	@keyframes ep-on {
		from { opacity: 0.25; transform: scale(0.82); }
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

	.fact .font-sub { font-size: 1.25rem; color: var(--muted); }

	@media (max-height: 720px) {
		.reel { grid-template-columns: repeat(var(--cols-short), 1fr); }
	}

	@media (prefers-reduced-motion: reduce) {
		.ep, .progress { animation: none; }
	}
</style>
