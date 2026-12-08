<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import PosterWall from "$lib/components/ui/PosterWall.svelte";
	import { proxied } from "$lib/utils/images";
	import { headlineChars, plural } from "$lib/utils/format";
	import type { GenreStat } from "$lib/server/stats";

	export let genres: GenreStat[];
	export let totalGenres: number;

	$: top = genres[0];
	$: rest = genres.slice(1, 5);
	$: maxRest = Math.max(1, ...rest.map((g) => g.percentage));
	$: wall = (top.posters ?? []).map(proxied);
</script>

<Scene
	id="genre-card"
	title="Your genres"
	bg="var(--cobalt)"
	ink="var(--paper-rgb)"
	accent="var(--lime)"
>
	<svelte:fragment slot="backdrop">
		<PosterWall posters={wall} cols={3} />
		<div class="shade" aria-hidden="true"></div>
	</svelte:fragment>

	<span class="label lead fx-fade" style="--d:200ms">Top genre</span>
	<h2 class="name font-headline fit-headline" style="--chars:{headlineChars(top.name)}; --fit-max:7rem">
		<span class="mask"><span style="--d:300ms">{top.name}</span></span>
	</h2>
	<p class="top-share">
		<strong class="share font-headline fx-pop" style="--d:650ms">{top.percentage}%</strong>
		<span class="font-sub fx-fade" style="--d:750ms">of your viewing</span>
	</p>

	{#if rest.length}
		<ol class="rest">
			{#each rest as genre, i}
				<li class="fx-up" style="--d:{850 + i * 110}ms">
					<span class="bar fx-grow" style="--w:{(genre.percentage / maxRest) * 100}%; --d:{950 + i * 110}ms"></span>
					<span class="stack" aria-hidden="true">
						{#each (genre.posters ?? []).slice(0, 3) as src, j}
							<img src={proxied(src)} alt="" decoding="async" style="--j:{j}" />
						{/each}
					</span>
					<span class="genre font-headline">{genre.name}</span>
					<span class="pct label">{genre.percentage}%</span>
				</li>
			{/each}
		</ol>
	{/if}
</Scene>

<style>
	.lead { color: var(--muted); }

	.top-share {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin: 0;
	}

	.top-share .font-sub { font-size: 1.35rem; color: var(--muted); }

	.share {
		font-size: clamp(3.2rem, 15vw, 5rem);
		line-height: 0.8;
		color: var(--accent);
	}

	.rest {
		list-style: none;
		margin: 0.6rem 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}

	li {
		position: relative;
		display: grid;
		grid-template-columns: 2.8rem 1fr auto;
		align-items: center;
		gap: 0.6rem;
		padding: 0.6rem 0.75rem;
		isolation: isolate;
	}

	/* The row's bar sits behind its own label: the list reads as text and as a chart. */
	.bar {
		position: absolute;
		inset: 0 auto 0 0;
		width: var(--w);
		min-width: 0.5rem;
		background: rgb(var(--ink-rgb) / 0.16);
		border-left: 3px solid var(--accent);
		z-index: -1;
	}

	@media (max-height: 720px) {
		li { padding: 0.4rem 0.75rem; }
	}

	/* Three posters from the genre, fanned like a small hand. */
	.stack { position: relative; width: 2.6rem; height: 2.4rem; }

	.stack img {
		position: absolute;
		left: calc(var(--j) * 0.55rem);
		top: 0;
		height: 100%;
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 2px;
		box-shadow: -2px 2px 6px rgba(0, 0, 0, 0.45);
		transform: rotate(calc((var(--j) - 1) * 7deg));
	}

	.shade {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		background: linear-gradient(to top, var(--cobalt) 0%, var(--cobalt) 45%, rgba(35, 64, 255, 0.6) 72%, rgba(35, 64, 255, 0.3) 100%);
	}

	.genre { font-size: clamp(1.5rem, 6.5vw, 2rem); line-height: 1; }

	.pct { color: var(--ink); }
</style>
