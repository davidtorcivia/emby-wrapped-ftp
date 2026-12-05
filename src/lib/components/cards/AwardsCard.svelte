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

	$: awards = stats.awards.slice(0, 8);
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

	// The envelopes start opening once the slide is on screen (after the board deals in).
	onMount(() => {
		let delay: ReturnType<typeof setTimeout>;
		const stop = whenActive(root, () => (delay = setTimeout(() => ((started = true), restart()), 1400)));
		return () => (stop(), clearTimeout(delay), clearInterval(timer));
	});

	const hide = (e: Event) => ((e.currentTarget as HTMLElement).style.display = "none");
</script>

<Scene id="awards-card" title="Your {stats.year} awards" bg="var(--carbon)" ink="var(--paper-rgb)" accent="var(--gold)">
	<div slot="backdrop" class="spotlight" aria-hidden="true"></div>

	<div class="awards" bind:this={root} style="--hold:{HOLD}s">
		<!-- The spotlight: one award at a time, each revealed like a card turned over. -->
		{#key current}
			<section class="stage" class:opening={started} aria-live="polite">
				{#if award.imageUrl}
					<img class="art fx-pop" class:person src={proxied(award.imageUrl)} alt="" style="--d:250ms" on:error={hide} />
				{/if}
				<div class="copy">
					<span class="label category fx-fade" style="--d:150ms">{award.category}</span>
					<h2 class="title font-headline fit-headline" style="--chars:{headlineChars(award.title) + (award.imageUrl ? 4 : 0)}; --fit-max:4.5rem">
						<span class="mask"><span style="--d:250ms">{award.title}</span></span>
					</h2>
					<span class="font-sub subtitle fx-fade" style="--d:450ms">{award.subtitle}</span>
				</div>
				<strong class="value font-headline fx-pop" style="--d:500ms">{award.value}</strong>
				<span class="shine" aria-hidden="true"></span>
			</section>
		{/key}

		<!-- The board: every winner; the one in the spotlight is lit and counts down to the next. -->
		<ol class="board">
			{#each awards as a, i}
				<li class="fx-up" style="--d:{700 + i * 70}ms">
					<button type="button" class:on={i === current} on:click={() => pick(i)} aria-label="{a.category}: {a.title}">
						<span class="label cat">{a.category}</span>
						<span class="font-headline who">{a.title}</span>
						{#if i === current && started}<span class="fuse"></span>{/if}
					</button>
				</li>
			{/each}
		</ol>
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

	.awards { display: flex; flex-direction: column; gap: 1rem; }

	.stage {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-areas: "art copy" "value value";
		gap: 0.8rem 1rem;
		align-items: end;
		min-height: 19rem;
		padding-bottom: 1rem;
		border-bottom: 1.5px solid var(--accent);
		overflow: hidden;
	}

	/* Each new award flips up like a card being turned over. */
	.stage.opening { animation: turn 0.7s var(--ease-out) both; transform-origin: 50% 100%; }

	@keyframes turn {
		from { opacity: 0; transform: perspective(700px) rotateX(-70deg); }
	}

	/* A glint across the winner as it lands. */
	.shine {
		position: absolute;
		inset: 0;
		background: linear-gradient(105deg, transparent 40%, rgba(255, 220, 130, 0.28) 50%, transparent 60%);
		transform: translateX(-100%);
		animation: glint 1.2s ease-out 0.45s both;
		pointer-events: none;
	}

	@keyframes glint { to { transform: translateX(100%); } }

	.art {
		grid-area: art;
		width: clamp(92px, 30vw, 140px);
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

	.board {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.45rem;
	}

	.board button {
		position: relative;
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.5rem 0.6rem 0.55rem;
		text-align: left;
		color: inherit;
		background: rgb(var(--ink-rgb) / 0.06);
		border: 1.5px solid var(--line);
		border-radius: 6px;
		overflow: hidden;
		cursor: pointer;
		transition: background 0.3s, border-color 0.3s, transform 0.3s var(--ease-out);
	}

	.board button.on {
		background: rgba(255, 201, 60, 0.14);
		border-color: var(--accent);
		transform: translateY(-2px);
	}

	.cat { font-size: 0.68rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.on .cat { color: var(--accent); }

	.who {
		font-size: 1.1rem;
		line-height: 1.05;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* Burns down while this award holds the spotlight. */
	.fuse {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 3px;
		width: 100%;
		background: var(--accent);
		transform-origin: left center;
		animation: fuse var(--hold) linear both;
	}

	@keyframes fuse { from { transform: scaleX(0); } }

	/* The export is a still: no glint or countdown; html2canvas crops clipped glyph tops. */
	:global(.snapshot-mode) .spotlight, :global(.snapshot-mode) .shine, :global(.snapshot-mode) .fuse { display: none; }
	:global(.snapshot-mode) .who, :global(.snapshot-mode) .cat, :global(.snapshot-mode) .stage { overflow: visible; }
	/* …and draws big numbers lower than the browser does. */
	:global(.snapshot-mode) .value { margin-bottom: 1.4rem; }

	@media (max-height: 720px) {
		.subtitle { display: none; }
		.stage { min-height: 11rem; gap: 0.5rem 0.8rem; }
		.art { width: 72px; }
		.value { font-size: 3.4rem; }
		.board button { padding: 0.35rem 0.55rem 0.4rem; }
	}

	@media (prefers-reduced-motion: reduce) {
		.stage.opening, .shine, .fuse, .spotlight { animation: none; }
	}
</style>
