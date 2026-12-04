<script lang="ts">
	import { onMount } from "svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	let visible = false;
	let phase = 0;

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[80, 400, 800, 1200].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});

	$: collageItems = [...stats.topShows.slice(0, 3), ...stats.topMovies.slice(0, 3)];


	const sparks = Array(28).fill(null).map((_, i) => ({
		left: (i * 37) % 100,
		delay: (i % 10) * 0.42,
		duration: 5 + (i % 5) * 0.9,
		hue: [186, 272, 333, 43][i % 4],
		size: 3 + (i % 4)
	}));
</script>

<div class="card-base finale-card" class:visible id="finale-card">
	<div class="share-container">
		<ShareButton targetId="finale-card" fileName="emby-wrapped-finale.png" />
	</div>

	<div class="poster-nebula" aria-hidden="true">
		{#each collageItems as item, index}
			<img
				src="/api/proxy-image?url={encodeURIComponent(item.tmdbImageUrl || item.imageUrl)}"
				alt=""
				class="nebula-poster poster-{index}"
			/>
		{/each}
	</div>
	<div class="nebula-vignette"></div>

	<div class="spark-field" aria-hidden="true">
		{#if phase >= 2}
			{#each sparks as spark}
				<span
					class="spark"
					style="left:{spark.left}%; animation-delay:{spark.delay}s; animation-duration:{spark.duration}s; width:{spark.size}px; height:{spark.size * 3}px; background:hsl({spark.hue}, 95%, 66%)"
				></span>
			{/each}
		{/if}
	</div>

	<div class="content">

		<h1 class="title font-display" class:show={phase >= 1}>
			<span>{stats.year}</span>
			<span>Wrapped</span>
		</h1>

		<div class="final-stats" class:show={phase >= 3}>
			<div>
				<strong class="font-mono">
					{#if phase >= 3}<AnimatedNumber value={Math.round(stats.totalMinutes / 60)} duration={1500} />{:else}0{/if}
				</strong>
				<span>hours</span>
			</div>
			<div>
				<strong class="font-mono">
					{#if phase >= 3}<AnimatedNumber value={stats.totalPlays} duration={1600} />{:else}0{/if}
				</strong>
				<span>plays</span>
			</div>
			<div>
				<strong class="font-mono">
					{#if phase >= 3}<AnimatedNumber value={stats.activeDays} duration={1400} />{:else}0{/if}
				</strong>
				<span>active days</span>
			</div>
			<div>
				<strong class="font-mono">
					{#if phase >= 3}<AnimatedNumber value={stats.totalGenresExplored} duration={1100} />{:else}0{/if}
				</strong>
				<span>genres</span>
			</div>
		</div>

		<p class="thanks" class:show={phase >= 4}>Generated from your playback history.</p>
	</div>
</div>

<style>
	.finale-card {
		padding: 2rem 1.25rem 5.5rem;
		opacity: 0;
		transform: translateY(18px);
		transition: opacity 0.6s ease, transform 0.6s ease;
	}

	.finale-card.visible { opacity: 1; transform: translateY(0); }
	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 60; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	.poster-nebula {
		position: absolute;
		inset: -10%;
		pointer-events: none;
		opacity: 0.42;
		filter: saturate(1.2);
	}

	.nebula-poster {
		position: absolute;
		width: clamp(110px, 22vw, 210px);
		aspect-ratio: 2/3;
		object-fit: cover;
		border-radius: 22px;
		filter: blur(2px) brightness(0.72);
		box-shadow: 0 30px 90px rgba(0,0,0,0.48);
		animation: posterFloat 12s ease-in-out infinite alternate;
	}

	.poster-0 { left: 5%; top: 7%; transform: rotate(-14deg); }
	.poster-1 { right: 7%; top: 3%; transform: rotate(12deg); animation-delay: -3s; }
	.poster-2 { left: 11%; bottom: 3%; transform: rotate(9deg); animation-delay: -6s; }
	.poster-3 { right: 12%; bottom: 7%; transform: rotate(-8deg); animation-delay: -2s; }
	.poster-4 { left: 41%; top: -2%; transform: rotate(5deg); animation-delay: -5s; }
	.poster-5 { right: 38%; bottom: -4%; transform: rotate(-5deg); animation-delay: -8s; }

	@keyframes posterFloat {
		from { margin-top: -8px; }
		to { margin-top: 12px; }
	}

	.nebula-vignette {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 50% 45%, rgba(3,4,9,0.24) 0%, rgba(3,4,9,0.72) 58%, rgba(3,4,9,0.92) 100%),
			linear-gradient(180deg, rgba(3,4,9,0.15), rgba(3,4,9,0.72));
		z-index: 1;
	}

	.spark-field {
		position: absolute;
		inset: 0;
		overflow: hidden;
		z-index: 3;
		pointer-events: none;
	}

	.spark {
		position: absolute;
		top: -30px;
		border-radius: 99px;
		box-shadow: 0 0 14px currentColor;
		animation: sparkFall linear infinite;
		opacity: 0;
	}

	@keyframes sparkFall {
		0% { transform: translateY(-8vh) rotate(0deg); opacity: 0; }
		8% { opacity: 0.9; }
		100% { transform: translateY(112vh) rotate(320deg); opacity: 0; }
	}

	:global(.snapshot-mode) .spark-field { display: none !important; }

	.content {
		position: relative;
		z-index: 5;
		width: min(100%, 560px);
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 1.15rem;
	}
	.title, .final-stats, .signature, .thanks {
		opacity: 0;
		transform: translateY(20px);
		transition: all 0.7s var(--ease-cinema);
	}
	.title.show, .final-stats.show, .signature.show, .thanks.show {
		opacity: 1;
		transform: translateY(0);
	}

	.title {
		margin: 0;
		font-size: clamp(2.5rem, 11vw, 6.4rem);
		line-height: 0.84;
		font-weight: 800;
		text-transform: uppercase;
	}
	.title span { display: block; }
	.title span:first-child { color: white; }
	.title span:last-child {
		background: linear-gradient(110deg, var(--accent-primary), var(--accent-violet), var(--accent-rose), var(--accent-gold));
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		filter: drop-shadow(0 0 28px rgba(0,229,255,0.18));
	}

	.final-stats {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.6rem;
		padding: 0.75rem;
		border-radius: 24px;
		background: rgba(255,255,255,0.045);
		border: 1px solid rgba(255,255,255,0.08);
		backdrop-filter: blur(18px);
	}
	.final-stats div { padding: 0.55rem 0.25rem; }
	.final-stats strong { display: block; font-size: clamp(1.15rem, 5vw, 2rem); color: white; }
	.final-stats span { display: block; margin-top: 0.2rem; font-size: 0.58rem; letter-spacing: 0.14em; text-transform: uppercase; color: rgba(255,255,255,0.43); }

	.signature {
		margin: 0.2rem 0 0;
		max-width: 420px;
		font-size: 0.92rem;
		line-height: 1.45;
		color: rgba(255,255,255,0.68);
	}
	.thanks {
		margin: 0;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.62rem;
		color: rgba(255,255,255,0.48);
	}

	:global(.snapshot-mode) .poster-nebula { opacity: 0.72; }
	:global(.snapshot-mode) .nebula-poster { filter: blur(1px) brightness(0.92); }
	:global(.snapshot-mode) .nebula-vignette {
		background:
			radial-gradient(circle at 50% 42%, rgba(3,4,9,0.08) 0%, rgba(3,4,9,0.48) 58%, rgba(3,4,9,0.8) 100%),
			linear-gradient(180deg, rgba(3,4,9,0.08), rgba(3,4,9,0.56));
	}
	:global(.snapshot-mode) .content { gap: 1.15rem; }
	:global(.snapshot-mode) .title,
	:global(.snapshot-mode) .final-stats,
	:global(.snapshot-mode) .thanks {
		opacity: 1 !important;
		transform: none !important;
	}
	:global(.snapshot-mode) .title { font-size: 3.55rem; line-height: 0.92; }
	:global(.snapshot-mode) .final-stats { grid-template-columns: repeat(2, 1fr); margin-top: 0.35rem; }

	@media (max-width: 520px) {
		.content { gap: 0.85rem; }
		.final-stats { grid-template-columns: repeat(2, 1fr); gap: 0.2rem; }
	}
</style>
