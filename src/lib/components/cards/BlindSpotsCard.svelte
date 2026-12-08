<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { proxied } from "$lib/utils/images";
	import type { BlindSpotItem } from "$lib/server/recommendations";

	export let items: BlindSpotItem[];
	export let serverName = "your server";
	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;

	// Poster attempts per item: 0 = Emby (or TMDB), 1 = fallback, 2 = text fallback.
	let attempts: Record<string, number> = {};

	$: picks = items.slice(0, 3);
	$: art = backdrop === undefined ? picks.find((i) => i.backdropUrl)?.backdropUrl : backdrop ?? undefined;

	function srcFor(item: BlindSpotItem, attempt: number): string {
		if (attempt === 0) return proxied(item.imageUrl || item.tmdbImageUrl || "");
		return proxied(item.tmdbImageUrl || item.imageUrl || "");
	}

	function onError(item: BlindSpotItem) {
		const hasFallback = !!item.tmdbImageUrl && item.tmdbImageUrl !== item.imageUrl;
		attempts = { ...attempts, [item.id]: hasFallback ? (attempts[item.id] ?? 0) + 1 : 2 };
	}
</script>

<Scene id="blindspots-card" title="Watchlist blind spots" bg="var(--midnight)" ink="var(--paper-rgb)" accent="var(--lime)">
	<Backdrop slot="backdrop" src={art} height="40%" />

	<div class="head">
		<p class="label kicker fx-fade" style="--d:180ms">Already on {serverName}, unwatched</p>
		<h3 class="headline font-headline">
			<span class="mask"><span style="--d:260ms">Your next {picks.length}</span></span>
		</h3>
	</div>

	<ol class="picks">
		{#each picks as item, i}
			{@const attempt = attempts[item.id] ?? 0}
			<li class="pick fx-up" style="--d:{460 + i * 110}ms">
				<div class="poster">
					{#if attempt < 2 && (item.imageUrl || item.tmdbImageUrl)}
						<img
							src={srcFor(item, attempt)}
							alt=""
							decoding="async"
							on:error={() => onError(item)}
						/>
					{:else}
						<span class="blank font-headline">{item.name}</span>
					{/if}
					<span class="rank font-headline">0{i + 1}</span>
				</div>

				<div class="info">
					<div class="meta-row">
						<span class="tag label">{item.reasonTag}</span>
						<span class="meta label">
							{item.type === "show" ? "Series" : "Film"}{#if item.year} · {item.year}{/if}{#if item.rating} · {item.rating.toFixed(1)}★{/if}
						</span>
					</div>

					{#if item.embyUrl}
						<a
							class="name-link"
							href={item.embyUrl}
							target="_blank"
							rel="noopener noreferrer"
							on:click|stopPropagation
						>
							<span class="name font-headline">{item.name}</span>
							<span class="open-arrow" aria-hidden="true">↗</span>
						</a>
					{:else}
						<span class="name font-headline">{item.name}</span>
					{/if}

					<p class="reason">{item.reason}</p>
				</div>
			</li>
		{/each}
	</ol>
</Scene>

<style>
	.head {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.kicker {
		margin: 0;
		color: var(--muted);
	}

	.headline {
		margin: 0;
		font-size: clamp(2.8rem, 13vw, 4.6rem);
		line-height: 0.88;
		color: var(--accent);
	}

	.picks {
		list-style: none;
		margin: 0.15rem 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.72rem;
	}

	.pick {
		display: grid;
		grid-template-columns: clamp(3.9rem, 16vw, 4.7rem) minmax(0, 1fr);
		gap: 0.9rem;
		align-items: center;
		padding: 0.62rem;
		border-radius: 8px;
		border: 1.5px solid var(--line);
		background: rgb(var(--paper-rgb) / 0.055);
	}

	.poster {
		position: relative;
		width: 100%;
		aspect-ratio: 2 / 3;
		border-radius: 5px;
		overflow: hidden;
		background: rgb(var(--paper-rgb) / 0.08);
		box-shadow: 0 12px 24px -10px rgba(0, 0, 0, 0.72);
	}

	.poster img {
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
		padding: 0.35rem;
		text-align: center;
		font-size: 0.9rem;
		color: var(--ink);
	}

	.rank {
		position: absolute;
		top: 0.28rem;
		left: 0.28rem;
		padding: 0.12rem 0.32rem 0.08rem;
		border-radius: 3px;
		background: var(--accent);
		color: var(--carbon);
		font-size: 0.95rem;
		line-height: 0.9;
	}

	.info {
		display: flex;
		flex-direction: column;
		gap: 0.28rem;
		min-width: 0;
	}

	.meta-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.tag {
		display: inline-block;
		padding: 0.14rem 0.44rem 0.1rem;
		border-radius: 3px;
		background: var(--accent);
		color: var(--carbon);
		font-size: 0.75rem;
		letter-spacing: 0.08em;
		line-height: 1.1;
	}

	.meta {
		font-size: 0.78rem;
		color: var(--muted);
		letter-spacing: 0.07em;
	}

	.name-link {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		color: inherit;
		text-decoration: none;
		min-width: 0;
	}

	.name-link:hover .name {
		color: var(--accent);
	}

	.open-arrow {
		font-family: system-ui, sans-serif;
		font-size: 0.95rem;
		color: var(--accent);
		flex-shrink: 0;
	}

	.name {
		font-size: clamp(1.5rem, 6vw, 2rem);
		line-height: 0.95;
		padding-top: 0.06em;
		color: var(--ink);
		overflow: hidden;
		text-overflow: ellipsis;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
	}

	.reason {
		margin: 0;
		font-size: 0.95rem;
		line-height: 1.2;
		color: rgb(var(--paper-rgb) / 0.82);
		letter-spacing: 0.02em;
	}

	/* Snapshot export safety */
	:global(.snapshot-mode) .name {
		overflow: visible;
		-webkit-line-clamp: unset;
		display: block;
	}
	:global(.snapshot-mode) .open-arrow {
		display: none;
	}
</style>
