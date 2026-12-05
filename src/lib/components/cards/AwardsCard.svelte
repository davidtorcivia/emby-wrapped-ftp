<script lang="ts">
	import { onMount } from "svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import { headlineChars } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import { whenActive } from "$lib/utils/whenActive";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	/** Seconds each award holds the spotlight. */
	const HOLD = 3.6;

	$: awards = stats.awards;
	let current = 0;
	let started = false;
	let timer: ReturnType<typeof setInterval> | undefined;
	let root: HTMLDivElement;

	$: award = awards[current];
	$: person = award?.key === "actor" || award?.key === "director";

	function restart() {
		clearInterval(timer);
		if (awards.length > 1) timer = setInterval(() => (current = (current + 1) % awards.length), HOLD * 1000);
	}

	function pick(i: number) {
		current = i;
		restart();
	}

	// The envelopes start opening once the slide is on screen (after the reel deals in).
	onMount(() => {
		let delay: ReturnType<typeof setTimeout>;
		const stop = whenActive(root, () => (delay = setTimeout(() => ((started = true), restart()), 1400)));
		return () => (stop(), clearTimeout(delay), clearInterval(timer));
	});

	const hide = (e: Event) => ((e.currentTarget as HTMLElement).style.display = "none");
</script>

<Scene id="awards-card" title="Your {stats.year} awards" bg="var(--carbon)" ink="var(--paper-rgb)" accent="var(--gold)">
	<svelte:fragment slot="backdrop">
		<div class="spotlight" aria-hidden="true"></div>
		<div class="zone">
		<!-- The reel: every winner as a medal; it turns to bring the one in the spotlight to the centre. -->
		<div class="reel">
			<ol class="medals" style="--i:{current}">
				{#each awards as a, i}
					<li class="fx-up" style="--d:{700 + i * 70}ms; --bob:{(i % 3) * 0.7}s">
						<button type="button" class="medal" class:on={i === current} on:click={() => pick(i)} aria-label="{a.category}: {a.title}">
							<span class="disc" class:person={a.key === "actor" || a.key === "director"}>
								{#if a.imageUrl}<img src={proxied(a.imageUrl)} alt="" on:error={hide} />{/if}
								<b class="font-headline">{a.value}</b>
								{#if i === current && started}
									<svg class="fuse" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" pathLength="100" /></svg>
								{/if}
							</span>
							<span class="label cat">{a.category}</span>
						</button>
					</li>
				{/each}
			</ol>
		</div>
		</div>
	</svelte:fragment>

	<div class="awards" bind:this={root} style="--hold:{HOLD}s">

		<!-- The spotlight: one award at a time, each revealed like a card turned over. -->
		{#key current}
			<section class="stage" class:opening={started} aria-live="polite">
				{#if award.imageUrl}
					<img class="art fx-pop" class:person src={proxied(award.imageUrl)} alt="" style="--d:250ms" on:error={hide} />
				{/if}
				<div class="copy">
					<span class="label category fx-fade" style="--d:150ms">{award.category}</span>
					<h2 class="title font-headline fit-headline" style="--chars:{headlineChars(award.title) + (award.imageUrl ? 4 : 0)}; --fit-max:5rem">
						<span class="mask"><span style="--d:250ms">{award.title}</span></span>
					</h2>
					<span class="font-sub subtitle fx-fade" style="--d:450ms">{award.subtitle}</span>
				</div>
				<strong class="value font-headline fx-pop" style="--d:500ms">{award.value}</strong>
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
		background: radial-gradient(ellipse at 50% 0%, rgba(255, 201, 60, 0.24), transparent 62%);
		animation: sweep 1.6s var(--ease-out) both, breathe 5s ease-in-out 1.6s infinite alternate;
		pointer-events: none;
		z-index: 1;
	}

	@keyframes sweep { from { opacity: 0; transform: translateX(-90%) rotate(-12deg); } }
	@keyframes breathe { to { opacity: 0.55; } }

	.awards { display: flex; flex-direction: column; gap: 1.4rem; }

	.stage {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-areas: "art copy" "value value";
		gap: 0.8rem 1rem;
		align-items: end;
		min-height: 19rem;
		padding-top: 1.1rem;
		border-top: 1.5px solid var(--accent);
	}

	/* Each new award flips up like a card being turned over. */
	.stage.opening { animation: turn 0.7s var(--ease-out) both; transform-origin: 50% 100%; }

	@keyframes turn {
		from { opacity: 0; transform: perspective(700px) rotateX(-70deg); }
	}


	.art {
		grid-area: art;
		width: clamp(110px, 34vw, 170px);
		aspect-ratio: 2 / 3;
		object-fit: cover;
		object-position: center 20%;
		border-radius: 4px;
		box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.7);
	}

	.art.person { aspect-ratio: 1; border-radius: 50%; border: 3px solid var(--accent); }

	.copy {
		grid-area: copy;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-width: 0;
	}

	.stage:not(:has(.art)) .copy { grid-column: 1 / -1; }

	.category { color: var(--accent); }

	.title { margin: 0; }

	.subtitle { font-size: 1.1rem; color: var(--muted); }

	.value {
		grid-area: value;
		font-size: clamp(4.5rem, 25vw, 8rem);
		line-height: 0.8;
		color: var(--accent);
		text-transform: none;
	}

	/* Medals on a strip that slides so the current one sits mid-card; the rest bob in place. */
	/* The space the copy leaves; the reel sits in the middle of it. */
	.zone {
		position: relative;
		z-index: 2;
		flex: 1 0 auto;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.reel {
		container-type: inline-size;
		margin: 0 -1.5rem;
		overflow: hidden;
		-webkit-mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent);
		mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent);
	}

	@media (min-width: 768px) {
		.reel { margin: 0 -12rem; }
	}

	.medals {
		--step: 7.2rem;
		list-style: none;
		margin: 0;
		padding: 0.9rem 0 0.9rem;
		display: flex;
		width: max-content;
		transform: translateX(calc(50cqw - (var(--i) + 0.5) * var(--step)));
		transition: transform 0.9s var(--ease-out);
	}

	.medals li { width: var(--step); flex-shrink: 0; }

	.medal {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
		padding: 0;
		background: none;
		border: 0;
		color: inherit;
		cursor: pointer;
		opacity: 0.5;
		transform: scale(0.82);
		transition: opacity 0.5s, transform 0.7s var(--ease-spring);
		animation: bob 3.2s ease-in-out var(--bob) infinite alternate;
	}

	.medal.on { opacity: 1; transform: scale(1.12); animation: none; }

	@keyframes bob {
		from { translate: 0 -3px; }
		to { translate: 0 4px; }
	}

	/* The award's art in a coin, its value stamped across the bottom. */
	.disc {
		position: relative;
		width: 5.2rem;
		aspect-ratio: 1;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 35% 30%, #ffe08a, var(--accent) 55%, #b8860b);
		box-shadow: 0 0 0 3px var(--carbon), 0 0 0 5px rgba(255, 201, 60, 0.5), 0 14px 24px -10px rgba(0, 0, 0, 0.8);
		overflow: hidden;
	}

	.disc img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 18%;
	}

	.disc b {
		position: relative;
		margin-top: auto;
		width: 100%;
		padding: 0.15rem 0 0.35rem;
		text-align: center;
		font-size: 0.95rem;
		line-height: 1;
		color: var(--carbon);
		background: var(--accent);
		text-transform: none;
	}

	.disc:not(:has(img)) b { margin: 0; background: none; font-size: 1.3rem; }

	.on .disc { box-shadow: 0 0 0 3px var(--carbon), 0 0 0 6px var(--accent), 0 0 34px 4px rgba(255, 201, 60, 0.45); }

	.cat {
		font-size: 0.66rem;
		line-height: 1.15;
		text-align: center;
		color: var(--muted);
		max-width: 6rem;
	}

	.on .cat { color: var(--accent); }

	/* Burns round the coin while this award holds the spotlight. */
	.fuse {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
		fill: none;
		stroke: #fff;
		stroke-width: 2.5;
		stroke-dasharray: 100;
		animation: fuse var(--hold) linear both;
	}

	@keyframes fuse { from { stroke-dashoffset: 100; } }

	/* The export is a still: no glint or countdown; html2canvas crops clipped glyph tops. */
	:global(.snapshot-mode) .spotlight, :global(.snapshot-mode) .fuse { display: none; }
	:global(.snapshot-mode) .medal { animation: none; }
	/* html2canvas drops the stamped value below the coin's edge; the spotlight carries it anyway. */
	:global(.snapshot-mode) .disc b { display: none; }
	:global(.snapshot-mode) .stage { overflow: visible; }
	/* …and draws big numbers lower than the browser does. */
	:global(.snapshot-mode) .value { margin-bottom: 1.4rem; }

	@media (max-height: 720px) {
		.subtitle { display: none; }
		.stage { min-height: 11rem; gap: 0.5rem 0.8rem; }
		.art { width: 72px; }
		.value { font-size: 3.4rem; }
		.disc { width: 3.8rem; }
		.medals { --step: 5.8rem; }
	}

	@media (prefers-reduced-motion: reduce) {
		.stage.opening, .fuse, .spotlight, .medal { animation: none; }
	}
</style>
