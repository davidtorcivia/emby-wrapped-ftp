<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import { hoursOrMinutes, plural } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import type { TopItem } from "$lib/server/stats";

	/** The full ranked list. Personal stories start at #2 (#1 had its own card). */
	export let items: TopItem[];
	export let from = 1;
	export let type: "movies" | "shows";
	export let totalCount: number = 0;
	export let index = 0;
	export let title = "Runners-up";

	// Poster attempts per item: 0 = TMDB (or Emby), 1 = Emby fallback, 2 = give up.
	let attempts: Record<string, number> = {};

	$: runnersUp = items.slice(from, 5);
	$: noun = type === "shows" ? "series" : "film";
	$: total = totalCount || items.length;
	$: isShows = type === "shows";

	function srcFor(item: TopItem, attempt: number): string {
		return proxied(attempt === 0 ? item.tmdbImageUrl || item.imageUrl : item.imageUrl);
	}

	function onError(item: TopItem) {
		const next = (attempts[item.id] ?? 0) + 1;
		const hasFallback = !!item.tmdbImageUrl && item.tmdbImageUrl !== item.imageUrl;
		attempts = { ...attempts, [item.id]: hasFallback ? next : 2 };
	}
</script>

<Scene
	ghost=""
	id="top5-{type}-card"
	{index}
	{title}
	aside={isShows ? "Series" : "Films"}
	bg={isShows ? "var(--paper)" : "var(--lime)"}
	ink="var(--carbon-rgb)"
	accent={isShows ? "var(--vermilion)" : "var(--carbon)"}
>
	<h2 class="head font-headline">
		<span class="mask"><span style="--d:150ms">{isShows ? "Series" : "Films"} No. {from + 1}–{from + runnersUp.length}</span></span>
	</h2>

	<ol class="list">
		{#each runnersUp as item, i}
			{@const time = hoursOrMinutes(item.minutes)}
			<li class="fx-up" style="--d:{350 + i * 120}ms">
				<span class="rank font-headline">{from + i + 1}</span>
				<span class="thumb">
					{#if (attempts[item.id] ?? 0) < 2}
						<img src={srcFor(item, attempts[item.id] ?? 0)} alt="" on:error={() => onError(item)} />
					{/if}
				</span>
				<span class="meta">
					<span class="name font-headline">{item.name}</span>
					<span class="label time">{time.value} {time.unit}{item.episodes ? ` · ${item.episodes} ${plural(item.episodes, "episode")}` : ""}</span>
				</span>
			</li>
		{/each}
	</ol>

	{#if from > 0}
	<p class="total fx-fade" style="--d:{450 + runnersUp.length * 120}ms">
		<strong class="font-headline">{total.toLocaleString()}</strong>
		<span class="label">{noun === "series" ? "series" : plural(total, "film")} watched in all</span>
	</p>
	{/if}
</Scene>

<style>
	.head {
		font-size: clamp(2.6rem, 12vw, 4.5rem);
		margin: 0 0 0.3rem;
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	li {
		display: grid;
		grid-template-columns: 2.6rem 3.4rem 1fr;
		align-items: center;
		gap: 0.9rem;
		padding: 0.7rem 0;
		border-top: 1.5px solid var(--line);
	}

	li:last-child { border-bottom: 1.5px solid var(--line); }

	.rank {
		font-size: 3.2rem;
		line-height: 0.8;
		color: var(--accent);
		text-align: center;
	}

	.thumb {
		width: 3.4rem;
		aspect-ratio: 2 / 3;
		border-radius: 3px;
		overflow: hidden;
		background: var(--line);
		box-shadow: 0 8px 18px -8px rgba(0, 0, 0, 0.5);
	}

	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.meta {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		min-width: 0;
	}

	.name {
		font-size: clamp(1.35rem, 6vw, 1.85rem);
		line-height: 1;
		padding-top: 0.08em;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.time { color: var(--muted); }

	/* html2canvas crops glyph tops inside clipped boxes. */
	:global(.snapshot-mode) .name { display: block; overflow: visible; }

	@media (max-height: 720px) {
		li { padding: 0.45rem 0; }
		.thumb { width: 2.8rem; }
		li { grid-template-columns: 2.4rem 2.8rem 1fr; }
	}

	.total {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0.3rem 0 0;
	}

	.total strong { font-size: clamp(2.2rem, 10vw, 3rem); line-height: 0.85; }

	.total .label { color: var(--muted); }
</style>
