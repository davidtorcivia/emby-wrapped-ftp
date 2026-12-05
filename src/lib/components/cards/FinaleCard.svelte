<script lang="ts">
	import { hoursOrMinutes, plural } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";
	import ShareButton from "../ui/ShareButton.svelte";
	import PosterWall from "../ui/PosterWall.svelte";
	import { posterUrl } from "$lib/utils/images";
	import AnimatedNumber from "../ui/AnimatedNumber.svelte";

	export let stats: UserStats;

	$: watched = hoursOrMinutes(stats.totalMinutes);
	$: credits = [
		{ role: "Series", names: stats.topShows.slice(0, 5).map((s) => s.name) },
		{ role: "Films", names: stats.topMovies.slice(0, 5).map((m) => m.name) },
		{ role: "Featuring", names: stats.topActors.slice(0, 3).map((p) => p.name) },
		{ role: "Directed by", names: stats.topDirectors.slice(0, 1).map((p) => p.name) },
		{ role: "Genres", names: stats.topGenres.slice(0, 3).map((g) => g.name) },
	].filter((c) => c.names.length > 0);
	$: totals = [
		{ value: watched.value, label: watched.unit },
		{ value: stats.totalPlays, label: plural(stats.totalPlays, "play") },
		{ value: stats.activeDays, label: `active ${plural(stats.activeDays, "day")}` },
		{ value: stats.totalGenresExplored, label: plural(stats.totalGenresExplored, "genre") },
	];
	$: posters = [...stats.topShows, ...stats.topMovies].map(posterUrl).filter(Boolean);
</script>

<div class="card-base scene finale" id="finale-card">
	<div class="share-container">
		<ShareButton targetId="finale-card" fileName="emby-wrapped-finale.png" />
	</div>

	<h2 class="scene-title"><span>End credits</span></h2>

	<PosterWall {posters} cols={4} />
	<div class="dim" aria-hidden="true"></div>

	<!-- The roll rests with the summary in frame; it only animates up into place. -->
	<div class="window">
		<div class="roll">
			<section class="credit">
				<span class="label role">Starring</span>
				<strong class="font-headline star">{stats.username}</strong>
			</section>

			{#each credits as credit}
				<section class="credit">
					<span class="label role">{credit.role}</span>
					{#each credit.names as name}
						<span class="font-sub name">{name}</span>
					{/each}
				</section>
			{/each}

			<section class="summary">
				<div class="lockup">
					<span class="font-headline year">{stats.year}</span>
					<span class="font-sub wrapped">Wrapped</span>
				</div>
				<div class="totals">
					{#each totals as total}
						<div>
							<strong class="font-headline"><AnimatedNumber value={Number(total.value)} duration={1600} /></strong>
							<span class="label">{total.label}</span>
						</div>
					{/each}
				</div>
			</section>
		</div>
	</div>
</div>

<style>
	.finale {
		--bg: var(--carbon);
		--ink-rgb: var(--paper-rgb);
		--accent: var(--vermilion);
	}

	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 60; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	/* Posters stay as texture behind the roll; the summary sits on solid black. */
	.dim {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		background: linear-gradient(to top, var(--carbon) 0%, var(--carbon) 30%, rgba(12, 11, 15, 0.82) 55%, rgba(12, 11, 15, 0.7) 100%);
	}

	.window {
		position: absolute;
		inset: 6.5rem 1.5rem 6.25rem;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		z-index: 2;
		/* Credits dissolve into the poster wall at the top edge instead of under a painted band. */
		-webkit-mask-image: linear-gradient(transparent, #000 32%);
		mask-image: linear-gradient(transparent, #000 32%);
	}

	/* html2canvas ignores masks: start the window below the title instead. */
	:global(.snapshot-mode) .window { top: 8.5rem; }

	.roll {
		width: 100%;
		max-width: 30rem;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2.25rem;
		text-align: center;
		padding-bottom: 0.75rem;
		animation: roll 5s cubic-bezier(0.22, 0.61, 0.36, 1) 0.4s both;
	}

	@keyframes roll {
		from { transform: translateY(105%); }
	}


	.credit {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
	}

	.role {
		color: var(--accent);
		margin-bottom: 0.2rem;
	}

	.star {
		font-size: clamp(2.6rem, 13vw, 4.5rem);
		overflow-wrap: anywhere;
	}

	.name {
		font-size: var(--t-sub);
		line-height: 1.15;
	}

	.summary {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.5rem;
		padding-top: 1.5rem;
		border-top: 1.5px solid var(--line);
	}

	.lockup {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
	}

	.year {
		font-size: clamp(5.5rem, 30vw, 10rem);
		color: var(--accent);
		line-height: 0.8;
	}

	.wrapped { font-size: clamp(2rem, 9vw, 3.5rem); }

	.totals {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.5rem;
	}

	.totals div {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
	}

	.totals strong {
		font-size: clamp(1.9rem, 8.5vw, 3rem);
		line-height: 0.85;
	}

	.totals .label { color: var(--muted); font-size: 0.6875rem; letter-spacing: 0.1em; }

	@media (min-width: 768px) {
		.window { inset: 7rem 7rem 6rem; }
	}

	@media (prefers-reduced-motion: reduce) {
		.roll { animation: none; }
	}
</style>
