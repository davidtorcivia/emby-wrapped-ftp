<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import { headlineChars } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	$: awards = stats.awards.slice(0, 4);
	$: featured = awards[0];
	$: others = awards.slice(1);
	let imageFailed = false;
	const hide = (e: Event) => ((e.currentTarget as HTMLElement).style.display = "none");
</script>

<Scene id="awards-card" title="Your {stats.year} awards" bg="var(--carbon)" ink="var(--paper-rgb)" accent="var(--gold)">
	<div slot="backdrop" class="spotlight" aria-hidden="true"></div>

	<section class="featured">
		{#if featured.imageUrl && !imageFailed}
			<img class="poster fx-pop" style="--d:300ms" src={proxied(featured.imageUrl)} alt="" on:error={() => (imageFailed = true)} />
		{/if}
		<div class="featured-copy">
			<span class="label category fx-fade" style="--d:200ms">{featured.category}</span>
			<h2 class="title font-headline fit-headline" style="--chars:{headlineChars(featured.title) + (featured.imageUrl ? 4 : 0)}; --fit-max:4.5rem">
				<span class="mask"><span style="--d:350ms">{featured.title}</span></span>
			</h2>
			<span class="font-sub subtitle fx-fade" style="--d:600ms">{featured.subtitle}</span>
		</div>
		<strong class="value font-headline fx-pop" style="--d:700ms">{featured.value}</strong>
	</section>

	{#if others.length}
		<ul class="others">
			{#each others as award, i}
				<li class="fx-up" class:has-face={award.imageUrl} style="--d:{850 + i * 110}ms">
					{#if award.imageUrl}
						<img class="face" class:person={award.key === "actor" || award.key === "director"} src={proxied(award.imageUrl)} alt="" on:error={hide} />
					{/if}
					<span class="label category">{award.category}</span>
					<span class="row">
						<span class="name font-headline">{award.title}</span>
						<span class="font-headline small-value">{award.value}</span>
					</span>
					<span class="font-sub note">{award.subtitle}</span>
				</li>
			{/each}
		</ul>
	{/if}
</Scene>

<style>
	/* A stage light that sweeps once, then rests on the featured award. */
	.spotlight {
		position: absolute;
		top: -20%;
		left: 50%;
		width: 140%;
		height: 90%;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 0%, rgba(255, 201, 60, 0.22), transparent 62%);
		animation: sweep 1.6s var(--ease-out) both;
		pointer-events: none;
		z-index: 1;
	}

	@keyframes sweep {
		from { opacity: 0; transform: translateX(-90%) rotate(-12deg); }
	}

	.featured {
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-areas: "poster copy" "value value";
		gap: 0.9rem 1rem;
		align-items: end;
		padding-bottom: 1.1rem;
		border-bottom: 1.5px solid var(--accent);
	}

	.poster {
		grid-area: poster;
		width: clamp(84px, 26vw, 120px);
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 4px;
		box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.7);
	}

	.featured-copy {
		grid-area: copy;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		min-width: 0;
	}

	.featured:not(:has(.poster)) .featured-copy { grid-column: 1 / -1; }

	.category { color: var(--accent); }

	.subtitle { font-size: 1.2rem; color: var(--muted); }

	.value, .small-value { text-transform: none; }

	.value {
		grid-area: value;
		font-size: clamp(4.5rem, 24vw, 8rem);
		line-height: 0.8;
		color: var(--accent);
	}

	.others {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	.others li {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		position: relative;
		padding: 0.7rem 0;
		border-bottom: 1.5px solid var(--line);
	}

	/* Headshot (actor, director) or poster beside the award. */
	.others li.has-face { padding-left: 4.1rem; }

	.face {
		position: absolute;
		left: 0;
		top: 50%;
		width: 3.2rem;
		height: 3.2rem;
		margin-top: -1.6rem;
		object-fit: cover;
		object-position: center 20%;
		border-radius: 4px;
		border: 2px solid var(--accent);
	}

	.face.person { border-radius: 50%; }

	.row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
	}

	.name {
		font-size: clamp(1.4rem, 6vw, 1.8rem);
		line-height: 1;
		padding-top: 0.08em;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.small-value {
		font-size: clamp(1.4rem, 6vw, 1.8rem);
		line-height: 1;
		color: var(--accent);
		flex-shrink: 0;
	}

	.note { font-size: 1rem; color: var(--muted); }

	/* html2canvas crops glyph tops inside clipped boxes. */
	:global(.snapshot-mode) .name { overflow: visible; }

	:global(.snapshot-mode) .spotlight { display: none; }

	@media (max-height: 720px) {
		.note { display: none; }
		.poster { width: 76px; }
		.value { font-size: 4rem; }
	}
</style>
