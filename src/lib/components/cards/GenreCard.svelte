<script lang="ts">
	import { onMount } from "svelte";
	import { UNICODE } from "$lib/utils/format";
	import type { GenreStat } from "$lib/server/stats";
	import ShareButton from "../ui/ShareButton.svelte";

	export let genres: GenreStat[];

	let visible = false;
	let phase = 0; // 0=hidden, 1=title, 2=top genre, 3-6=other genres, 7=personality

	onMount(() => {
		setTimeout(() => {
			visible = true;
			startNarrative();
		}, 100);
	});

	function startNarrative() {
		const numGenres = Math.min(genres.length, 5);
		// Dramatic reveal: title → top genre (hero) → other genres cascade → personality
		let delay = 0;
		const timeline: { phase: number; delay: number }[] = [];

		timeline.push({ phase: 1, delay: 0 }); // Title
		timeline.push({ phase: 2, delay: 500 }); // Top genre (featured)

		// Other genres cascade in
		for (let i = 1; i < numGenres; i++) {
			timeline.push({ phase: 2 + i, delay: 1100 + (i - 1) * 200 });
		}

		// Personality
		timeline.push({ phase: 10, delay: 1100 + (numGenres - 1) * 200 + 600 });

		timeline.forEach(({ phase: p, delay }) => {
			setTimeout(() => {
				phase = p;
			}, delay);
		});
	}

	$: displayGenres = genres.slice(0, 5);
	$: maxOtherPercentage = Math.max(1, displayGenres[1]?.percentage || 1);
	$: topGenre = genres[0];
	$: primaryGenre = genres[0]?.name || "Eclectic";
	$: secondaryGenre = genres[1]?.name || null;

	function getPersonality(): string {
		const numGenres = genres.length;
		const topPercent = genres[0]?.percentage || 0;
		const top = primaryGenre;
		const second = secondaryGenre;

		// Genre-specific titles
		const genreTitles: Record<string, string> = {
			Comedy: "The Laugh Seeker",
			Drama: "The Emotional Voyager",
			Action: "The Adrenaline Junkie",
			Thriller: "The Edge Dweller",
			Horror: "The Fear Connoisseur",
			"Sci-Fi": "The Frontier Explorer",
			Fantasy: "The Dream Weaver",
			Documentary: "The Truth Seeker",
			Romance: "The Heart Follower",
			Animation: "The Artful Eye",
			Crime: "The Case Cracker",
			Mystery: "The Puzzle Master",
			Adventure: "The Thrill Chaser",
			Family: "The Heartwarmer",
			War: "The History Witness",
			Western: "The Frontier Spirit",
			Musical: "The Melody Lover",
			"Science Fiction": "The Frontier Explorer",
		};

		const title = genreTitles[top] || `The ${top} Fan`;

		// Tagline based on viewing distribution
		if (topPercent > 60) {
			return `${title} - unshakably devoted`;
		}
		if (topPercent > 45) {
			return `${title} - with clear conviction`;
		}
		if (topPercent > 30) {
			if (second) {
				return `${title} - with a ${second} streak`;
			}
			return `${title} - leading the pack`;
		}
		if (topPercent > 20) {
			if (numGenres >= 5) {
				return `${title} - among many passions`;
			}
			return `${title} - first among equals`;
		}

		// Very balanced viewing - still use top genre but acknowledge breadth
		if (numGenres >= 6) {
			return `${title} - curator of all genres`;
		}

		return `${title} - with eclectic taste`;
	}

	function getGenreColor(index: number): string {
		const colors = ["#00e5ff", "#7dd3fc", "#a855f7", "#ffd166", "#ff4d8d"];
		return colors[index % colors.length];
	}
</script>

<div class="card-base" class:visible id="genre-card">
	<div class="share-container">
		<ShareButton targetId="genre-card" fileName="emby-wrapped-genres.png" />
	</div>

	<div class="card-content">
		<!-- Title -->
		<div class="title-section" class:show={phase >= 1}>
			<span class="unicode">{UNICODE.sparkle}</span>
			<h2 class="section-title font-display">Your Taste</h2>
		</div>

		<!-- Top Genre - Hero section -->
		{#if topGenre}
			<div class="hero-genre" class:show={phase >= 2}>
				<div
					class="hero-ring"
					class:animate={phase >= 2}
					style="--color: {getGenreColor(
						0,
					)}; --percent: {topGenre.percentage}"
				>
					<div class="hero-inner">
						<span class="hero-percent font-mono"
							>{topGenre.percentage}%</span
						>
					</div>
				</div>
				<h3 class="hero-name font-display">{topGenre.name}</h3>
				<p class="hero-subtitle">Your #1 Genre</p>
			</div>
		{/if}

		<!-- Other genres -->
		<div class="genre-list">
			{#each displayGenres.slice(1) as genre, i}
				<div class="genre-row" class:show={phase >= 3 + i}>
					<div class="genre-rank font-mono">#{i + 2}</div>
					<div class="genre-bar-wrap">
						<div
							class="genre-bar"
							class:animate={phase >= 3 + i}
							style="--target-width: {Math.max(12, (genre.percentage / maxOtherPercentage) * 100)}%; --color: {getGenreColor(
								i + 1,
							)}"
						></div>
					</div>
					<span class="genre-name">{genre.name}</span>
					<span class="genre-percent font-mono"
						>{genre.percentage}% · {Math.round(genre.minutes / 60)}h</span
					>
				</div>
			{/each}
		</div>

		<!-- Personality -->
		<div class="personality" class:show={phase >= 10}>
			<span class="personality-icon">{UNICODE.asterism}</span>
			<p>{getPersonality()}</p>
		</div>
	</div>
</div>

<style>
	.card-base {
		position: relative;
		width: 100%;
		min-height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		padding: 2rem 1.5rem;
		opacity: 0;
		transition: opacity 0.4s ease;
	}

	.card-base.visible {
		opacity: 1;
	}

	.share-container {
		position: absolute;
		top: 1.5rem;
		right: 1.5rem;
		z-index: 50;
	}

	:global(.snapshot-mode) .share-container {
		display: none !important;
	}

	.card-content {
		display: grid;
		grid-template-columns: minmax(190px, 0.82fr) minmax(280px, 1.18fr);
		align-items: center;
		gap: 1.4rem 2rem;
		width: 100%;
		max-width: 720px;
	}

	.title-section,
	.personality {
		grid-column: 1 / -1;
		justify-self: center;
	}

	/* Title */
	.title-section {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		opacity: 0;
		transform: translateY(-20px);
		transition: all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.title-section.show {
		opacity: 1;
		transform: translateY(0);
	}

	.unicode {
		font-family: "JetBrains Mono", monospace;
		font-size: 1.25rem;
		color: #00e5ff;
	}

	.section-title {
		font-size: clamp(1.55rem, 4vw, 2.2rem);
		font-weight: 700;
		color: white;
		margin: 0;
	}

	/* Hero Genre */
	.hero-genre {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		opacity: 0;
		transform: scale(0.8);
		transition: all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.hero-genre.show {
		opacity: 1;
		transform: scale(1);
	}

	.hero-ring {
		width: clamp(142px, 24vw, 190px);
		height: clamp(142px, 24vw, 190px);
		border-radius: 50%;
		background: conic-gradient(
			var(--color) 0deg,
			var(--color) 0deg,
			rgba(255, 255, 255, 0.1) 0deg
		);
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 0 40px rgba(0, 229, 255, 0.3);
		transition: background 1s cubic-bezier(0.16, 1, 0.3, 1);
	}

	.hero-ring.animate {
		background: conic-gradient(
			var(--color) 0deg,
			var(--color) calc(var(--percent) * 3.6deg),
			rgba(255, 255, 255, 0.1) calc(var(--percent) * 3.6deg)
		);
	}

	.hero-inner {
		width: calc(100% - 34px);
		height: calc(100% - 34px);
		border-radius: 50%;
		background: #0a0a0a;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.hero-percent {
		font-size: 1.75rem;
		font-weight: 700;
		color: white;
	}

	.hero-name {
		font-size: clamp(1.75rem, 5vw, 2.65rem);
		font-weight: 700;
		color: white;
		margin: 0;
		text-align: center;
		letter-spacing: -0.04em;
	}

	.hero-subtitle {
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.5);
		text-transform: uppercase;
		letter-spacing: 0.15em;
		margin: 0;
	}

	/* Genre List */
	.genre-list {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
		padding: 0.8rem;
		border-radius: 22px;
		background: linear-gradient(135deg, rgba(255,255,255,0.075), rgba(255,255,255,0.025));
		border: 1px solid rgba(255,255,255,0.09);
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 70px rgba(0,0,0,0.24);
		backdrop-filter: blur(18px) saturate(1.2);
	}

	.genre-row {
		display: grid;
		grid-template-columns: 30px minmax(70px, 1fr) minmax(70px, 0.9fr) 78px;
		align-items: center;
		gap: 0.65rem;
		padding: 0.65rem 0.7rem;
		border-radius: 14px;
		background: rgba(255,255,255,0.035);
		opacity: 0;
		transform: translateX(-20px);
		transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.genre-row.show {
		opacity: 1;
		transform: translateX(0);
	}

	.genre-rank {
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.4);
		width: 24px;
	}

	.genre-bar-wrap {
		flex: 1;
		height: 9px;
		background: rgba(255, 255, 255, 0.1);
		border-radius: 3px;
		overflow: hidden;
	}

	.genre-bar {
		height: 100%;
		width: 0%;
		background: var(--color);
		border-radius: 3px;
		transition: width 0.8s cubic-bezier(0.16, 1, 0.3, 1);
	}

	.genre-bar.animate {
		width: var(--target-width);
	}

	.genre-name {
		font-size: 0.875rem;
		font-weight: 500;
		color: white;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.genre-percent {
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.5);
		width: auto;
		font-size: 0.68rem;
		text-align: right;
	}

	/* Personality */
	.personality {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.8rem 1.15rem;
		background: linear-gradient(90deg, rgba(0,229,255,0.1), rgba(168, 85, 247, 0.12), rgba(255,77,141,0.09));
		border-radius: 999px;
		border: 1px solid rgba(255,255,255,0.13);
		box-shadow: 0 12px 34px rgba(0,0,0,0.22);
		opacity: 0;
		transform: translateY(20px);
		transition: all 0.5s ease;
	}

	.personality.show {
		opacity: 1;
		transform: translateY(0);
	}

	.personality-icon {
		font-family: "JetBrains Mono", monospace;
		color: rgba(255, 255, 255, 0.3);
	}

	.personality p {
		font-size: 0.875rem;
		color: rgba(255, 255, 255, 0.7);
		margin: 0;
		font-style: italic;
	}
	@media (max-width: 640px) {
		.card-content {
			display: flex;
			flex-direction: column;
			max-width: 390px;
			gap: 1.15rem;
		}
		.genre-row { grid-template-columns: 26px minmax(58px, 0.8fr) minmax(60px, 1fr) 62px; gap: 0.45rem; padding: 0.55rem; }
		.genre-percent { font-size: 0.6rem; }
	}
</style>
