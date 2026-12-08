<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { hoursOrMinutes, plural } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import type { TopItem } from "$lib/server/stats";

	/** The full ranked list; the hand shows five from `from`, #1 in the centre. */
	export let items: TopItem[];
	export let from = 0;
	export let type: "movies" | "shows";
	export let title = type === "shows" ? "Your top series" : "Your top films";
	export let bg = type === "shows" ? "var(--paper)" : "var(--lime)";
	export let accent = type === "shows" ? "var(--vermilion)" : "var(--carbon)";

	// Poster attempts per item: 0 = TMDB (or Emby), 1 = Emby fallback, 2 = give up.
	let attempts: Record<string, number> = {};

	$: hand = items.slice(from, from + 5);
	// Fan slot per item: the top title in the centre, the rest alternating outwards (0, -1, 1, -2, 2).
	$: centre = (hand.length % 2 ? 0 : 0.5);
	const slot = (i: number) => (i === 0 ? 0 : i % 2 ? -(i + 1) / 2 : i / 2);
	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;
	$: art = backdrop === undefined ? hand.find((i) => i.backdropUrl)?.backdropUrl : backdrop ?? undefined;

	function srcFor(item: TopItem, attempt: number): string {
		return proxied(attempt === 0 ? item.tmdbImageUrl || item.imageUrl : item.imageUrl);
	}

	function onError(item: TopItem) {
		const hasFallback = !!item.tmdbImageUrl && item.tmdbImageUrl !== item.imageUrl;
		attempts = { ...attempts, [item.id]: hasFallback ? (attempts[item.id] ?? 0) + 1 : 2 };
	}
</script>

<Scene id="top5-{type}-{from}-card" {title} {bg} ink="var(--carbon-rgb)" {accent}>
	<Backdrop slot="backdrop" src={art} height="52%" />

	<!-- Dealt like a hand of cards: each poster flies up from below and fans into place. -->
	<div class="fan" aria-hidden="true">
		{#each hand as item, i}
			{@const o = slot(i) + centre}
			<div class="card" style="--o:{o}; --abs:{Math.abs(o)}; --d:{300 + i * 110}ms; z-index:{10 - Math.round(Math.abs(o) * 2)}">
				{#if (attempts[item.id] ?? 0) < 2}
					<img src={srcFor(item, attempts[item.id] ?? 0)} alt="" decoding="async" on:error={() => onError(item)} />
				{:else}
					<span class="blank font-headline">{item.name}</span>
				{/if}
			</div>
		{/each}
	</div>

	<ul class="names">
		{#each hand as item, i}
			{@const time = hoursOrMinutes(item.minutes)}
			<li class="fx-up" style="--d:{750 + i * 90}ms">
				<span class="name font-headline">{item.name}</span>
				<span class="label time">{time.value} {time.unit}{item.episodes ? ` · ${item.episodes} ${plural(item.episodes, "ep")}` : ""}</span>
			</li>
		{/each}
	</ul>
</Scene>

<style>
	.fan {
		position: relative;
		height: clamp(170px, calc(100dvh - 560px), 280px);
		/* Outer cards drop and swing below the centre card; this keeps them off the list. */
		margin-bottom: calc(clamp(170px, calc(100dvh - 560px), 280px) * 0.3);
	}

	.card {
		--w: calc(clamp(170px, calc(100dvh - 560px), 280px) * 2 / 3);
		position: absolute;
		left: 50%;
		bottom: 0;
		width: var(--w);
		aspect-ratio: 2 / 3;
		margin-left: calc(var(--w) / -2);
		border-radius: 6px;
		overflow: hidden;
		background: var(--ink);
		box-shadow: 0 18px 34px -12px rgba(0, 0, 0, 0.55);
		transform-origin: 50% 120%;
		transform: translateX(calc(var(--o) * min(17vw, 6.5rem))) translateY(calc(var(--abs) * 6%)) rotate(calc(var(--o) * 8deg));
		animation: deal 0.85s var(--ease-out) both;
		animation-delay: var(--d);
	}

	@keyframes deal {
		from { opacity: 0; transform: translateY(80%) rotate(0deg) scale(0.8); }
	}

	.card img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.blank {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 0.5rem;
		text-align: center;
		color: var(--bg);
		font-size: 1.1rem;
	}

	.names {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		padding: 0.55rem 0;
		border-top: 2px solid var(--ink);
	}

	.name {
		font-size: clamp(1.4rem, 6vw, 1.9rem);
		line-height: 1;
		padding-top: 0.08em;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.time { color: var(--muted); flex-shrink: 0; }

	/* html2canvas crops glyph tops inside clipped boxes. */
	:global(.snapshot-mode) .name { overflow: visible; }
	/* html2canvas loses images inside rotated boxes that clip; the image rounds itself instead. */
	:global(.snapshot-mode) .card { overflow: visible; }
	:global(.snapshot-mode) .card img { border-radius: 6px; }

	@media (prefers-reduced-motion: reduce) {
		.card { animation: none; }
	}
</style>
