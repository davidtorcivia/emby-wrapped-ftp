<script lang="ts">
	import { onMount } from "svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import { headlineChars } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import { observeActive } from "$lib/utils/whenActive";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	/** Seconds each award holds the spotlight. */
	const HOLD = 4.2;

	$: awards = stats.awards;
	$: n = awards.length;
	// How many coins show either side; fewer for a short set, so the one wrapping round stays hidden.
	$: reach = n >= 6 ? 2 : n >= 4 ? 1 : 0;
	let current = 0;
	let started = false;
	let timer: ReturnType<typeof setInterval> | undefined;
	let root: HTMLDivElement;

	$: award = awards[current];

	/** Where coin i sits on the ring relative to the current one: 0 front, ±1 beside it, and so on round. */
	function slot(i: number, cur: number, count: number): number {
		let k = (i - cur + count) % count;
		if (k > count / 2) k -= count;
		return k;
	}

	function restart() {
		clearInterval(timer);
		if (n > 1) timer = setInterval(() => (current = (current + 1) % n), HOLD * 1000);
	}

	function pick(i: number) {
		current = i;
		restart();
	}

	// Coins rotate only while this slide is active; pauses automatically when swiped away.
	onMount(() => {
		let delay: ReturnType<typeof setTimeout> | undefined;
		const stop = observeActive(root, (active) => {
			clearTimeout(delay);
			clearInterval(timer);
			if (active) {
				if (started) {
					restart();
				} else {
					delay = setTimeout(() => {
						started = true;
						restart();
					}, 1200);
				}
			}
		});
		return () => {
			stop();
			clearTimeout(delay);
			clearInterval(timer);
		};
	});

	const hide = (e: Event) => ((e.currentTarget as HTMLElement).style.display = "none");
</script>

<Scene id="awards-card" title="Your {stats.year} awards" bg="var(--carbon)" ink="var(--paper-rgb)" accent="var(--gold)">
	<svelte:fragment slot="backdrop">
		<div class="spotlight" aria-hidden="true"></div>
		<!-- A ring of gold coins, one per award, turning to bring each winner to the front. -->
		<div class="zone" style="--hold:{HOLD}s">
			<div class="halo" aria-hidden="true"><div class="rays"></div></div>
			<ol class="coins">
				{#each awards as a, i}
					{@const k = slot(i, current, n)}
					<li style="--k:{k}; --ak:{Math.abs(k)}; --bob:{(i % 4) * 0.6}s" class:on={k === 0} class:far={Math.abs(k) > reach}>
						<button type="button" class="coin" on:click={() => pick(i)} aria-label="{a.category}: {a.title}" tabindex={Math.abs(k) > reach ? -1 : 0}>
							<span class="face">
								{#if a.imageUrl}
									<img src={proxied(a.imageUrl)} alt="" decoding="async" on:error={hide} />
								{:else}
									<b class="font-headline">{a.value}</b>
								{/if}
							</span>
						</button>
						{#if k === 0 && started}
							{#key current}
								<span class="fuse" aria-hidden="true"><svg viewBox="0 0 100 100"><circle class="glow" cx="50" cy="50" r="48" pathLength="100" /><circle cx="50" cy="50" r="48" pathLength="100" /></svg></span>
							{/key}
						{/if}
					</li>
				{/each}
			</ol>
		</div>
	</svelte:fragment>

	<div class="awards" bind:this={root}>
		{#key current}
			<section class="stage" aria-live="polite">
				<span class="label category fx-fade" style="--d:150ms">{award.category}</span>
				<h2 class="title font-headline fit-headline" style="--chars:{headlineChars(award.title)}; --fit-max:5rem">
					<span class="mask"><span style="--d:220ms">{award.title}</span></span>
				</h2>
				<div class="foot">
					<strong class="value font-headline fx-pop" style="--d:420ms">{award.value}</strong>
					<span class="font-sub subtitle fx-fade" style="--d:520ms">{award.subtitle}</span>
				</div>
			</section>
		{/key}
	</div>
</Scene>

<style>
	/* A stage light that sweeps in, then breathes. */
	.spotlight {
		position: absolute;
		top: -20%;
		left: 50%;
		width: 140%;
		height: 80%;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 0%, rgba(255, 201, 60, 0.22), transparent 62%);
		animation: sweep 1.6s var(--ease-out) both, breathe 5s ease-in-out 1.6s infinite alternate;
		pointer-events: none;
		z-index: 1;
	}

	@keyframes sweep { from { opacity: 0; transform: translateX(-90%) rotate(-12deg); } }
	@keyframes breathe { to { opacity: 0.55; } }

	/* The space the copy leaves: the coins fill it, and their light spills past it freely. */
	.zone {
		--size: min(64cqh, 46cqw, 14rem);
		position: relative;
		z-index: 2;
		flex: 1 1 0;
		min-height: 9.5rem;
		align-self: stretch;
		margin: 0 -1.5rem;
		container-type: size;
	}

	@media (min-width: 768px) {
		.zone { margin: 0 -7rem; }
	}

	/* Light behind the front coin: a warm bloom and slow-turning rays, round and feathered. */
	.halo {
		position: absolute;
		left: 50%;
		top: 50%;
		width: calc(var(--size) * 2.8);
		aspect-ratio: 1;
		translate: -50% -50%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgba(255, 201, 60, 0.38), rgba(255, 201, 60, 0.08) 55%, transparent);
		animation: bloom 2.4s ease-in-out infinite alternate;
		will-change: transform, opacity;
		pointer-events: none;
	}

	.rays {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: repeating-conic-gradient(rgba(255, 220, 140, 0.16) 0 4deg, transparent 4deg 13deg);
		-webkit-mask-image: radial-gradient(closest-side, #000 25%, transparent 92%);
		mask-image: radial-gradient(closest-side, #000 25%, transparent 92%);
		will-change: transform;
		animation: spin 48s linear infinite;
	}

	@keyframes bloom { from { opacity: 0.7; scale: 0.94; } to { opacity: 1; scale: 1.04; } }
	@keyframes spin { to { transform: rotate(360deg); } }

	.coins {
		list-style: none;
		margin: 0;
		padding: 0;
		position: absolute;
		inset: 0;
	}

	/* Each coin's place on the arc: beside the front one it steps back, turns in and dims. */
	.coins li {
		position: absolute;
		left: 50%;
		top: 50%;
		width: var(--size);
		height: var(--size);
		margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
		/* Perspective per coin, not a shared 3D scene: overlapping coins in one scene get cut into
		   triangles to depth-sort them, which Android draws with pieces missing. Stacking is by z-index. */
		z-index: calc(10 - var(--ak));
		transform:
			perspective(1100px)
			translateX(calc(var(--k) * var(--size) * 0.8))
			translateZ(calc(var(--ak) * var(--size) * -0.95))
			rotateY(calc(var(--k) * -34deg));
		opacity: calc(1 - var(--ak) * 0.3);
		transition: transform 1.1s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.8s ease;
		animation: deal 1s cubic-bezier(0.22, 1, 0.36, 1) calc(0.35s + var(--ak) * 0.12s) both;
	}

	.coins li.far { opacity: 0; visibility: hidden; pointer-events: none; }
	.coins li.far .coin { animation-play-state: paused; }

	@keyframes deal { from { opacity: 0; translate: 0 40%; } }

	.coin {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		cursor: pointer;
		animation: bob 3.6s ease-in-out var(--bob) infinite alternate;
	}

	@keyframes bob { from { translate: 0 -4px; } to { translate: 0 5px; } }

	/* Struck gold: a metal rim with the award's art set in it. */
	.face {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		overflow: hidden;
		background-color: #e0a91c;
		background-image: conic-gradient(from 210deg, #fff1b8, #d9a21a, #fff6cf, #a87a0c, #ffe08a, #c08f17, #fff1b8);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.55),
			inset 0 -8px 16px rgba(110, 70, 0, 0.55),
			0 24px 36px -14px rgba(0, 0, 0, 0.85);
	}

	/* Coins away from the front fall into shadow via GPU-composited opacity overlay (no CSS filter repaint). */
	.face::before {
		content: "";
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: rgba(12, 10, 8, 0.52);
		opacity: 0;
		transition: opacity 0.7s ease;
		z-index: 3;
		pointer-events: none;
	}
	.coins li:not(.on) .face::before { opacity: 1; }

	.face img {
		position: absolute;
		inset: 9%;
		width: 82%;
		height: 82%;
		border-radius: 50%;
		object-fit: cover;
		object-position: center 18%;
		box-shadow: 0 0 0 3px rgba(90, 56, 0, 0.55);
	}

	.face b {
		font-size: calc(var(--size) * 0.24);
		color: var(--carbon);
		text-transform: none;
	}

	/* A gleam across the coin as it lands (clipped to the round face). */
	.face::after {
		content: "";
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: linear-gradient(115deg, transparent 32%, rgba(255, 255, 255, 0.6) 48%, rgba(255, 255, 255, 0.15) 54%, transparent 66%);
		transform: translateX(-130%);
	}

	/* The front coin is tossed: it spins in on its edge and settles, then the light catches it. */
	.on .face { animation: toss 1.1s cubic-bezier(0.2, 0.9, 0.25, 1) both; }
	.on .face::after { animation: gleam 1.2s ease-out 0.75s both; }

	@keyframes toss {
		from { transform: perspective(700px) rotateY(-540deg) scale(0.8); }
		70% { transform: perspective(700px) rotateY(12deg) scale(1.04); }
		to { transform: perspective(700px); }
	}

	@keyframes gleam { to { transform: translateX(130%); } }

	/* Burns round the front coin while it holds the spotlight. */
	.fuse {
		position: absolute;
		inset: -7%;
		pointer-events: none;
	}

	.fuse svg {
		display: block;
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-dasharray: 100;
		animation: fuse var(--hold) linear both;
	}

	.fuse circle.glow {
		stroke-width: 4.5;
		opacity: 0.28;
	}

	@keyframes fuse { from { stroke-dashoffset: 100; } }

	.awards { display: flex; flex-direction: column; }

	/* The winner's card under the coins. */
	.stage {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		padding-top: 1rem;
		border-top: 1.5px solid var(--accent);
	}

	.category { color: var(--accent); }

	.title { margin: 0; }

	.foot { display: flex; align-items: baseline; gap: 0.9rem; flex-wrap: wrap; margin-top: 0.2rem; }

	.value {
		font-size: clamp(3.4rem, 17vw, 6rem);
		line-height: 0.82;
		color: var(--accent);
		text-transform: none;
	}

	.subtitle { font-size: 1.1rem; color: var(--muted); max-width: 16rem; }

	/* The export is a still: the front coin alone, flat, without light effects html2canvas can't draw. */
	:global(.snapshot-mode) .spotlight, :global(.snapshot-mode) .halo, :global(.snapshot-mode) .fuse { display: none; }
	:global(.snapshot-mode) .coins li:not(.on) { display: none; }
	:global(.snapshot-mode) .coins li, :global(.snapshot-mode) .coin, :global(.snapshot-mode) .face { animation: none; transform: none; translate: none; }
	:global(.snapshot-mode) .face::before, :global(.snapshot-mode) .face::after { display: none; }
	:global(.snapshot-mode) .face { background-image: none; background-color: var(--accent); box-shadow: none; }
	/* …and draws big numbers lower than the browser does. */
	:global(.snapshot-mode) .value { margin-bottom: 1.2rem; }

	@media (max-height: 720px) {
		.subtitle { display: none; }
		.value { font-size: 3.2rem; }
	}

	@media (prefers-reduced-motion: reduce) {
		.spotlight, .halo, .rays, .coins li, .coin, .on .face, .on .face::after, .fuse svg { animation: none; }
		.coins li { transition: none; }
	}
</style>
