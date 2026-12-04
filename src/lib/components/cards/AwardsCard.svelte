<script lang="ts">
	import { onMount } from "svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import { UNICODE } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	let visible = false;
	let phase = 0;

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[0, 350, 750, 1100, 1450, 1800].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});

	$: awards = stats.awards.slice(0, 5);
	$: featured = awards[0];
	$: remaining = awards.slice(1);

	function accentColor(accent?: string): string {
		return {
			cyan: "#00e5ff",
			violet: "#a855f7",
			gold: "#ffd166",
			rose: "#ff4d8d"
		}[accent || "cyan"] || "#00e5ff";
	}
</script>

<div class="card-base awards-card" class:visible id="awards-card">
	<div class="share-container">
		<ShareButton targetId="awards-card" fileName="emby-wrapped-awards.png" />
	</div>

	<div class="spotlight one"></div>
	<div class="spotlight two"></div>

	<div class="content">
		<div class="kicker" class:show={phase >= 1}>
			<span>{UNICODE.asterism}</span>
			<span>the personal awards</span>
			<span>{UNICODE.asterism}</span>
		</div>

		<h2 class="title font-display" class:show={phase >= 1}>No algorithm.<br />Just evidence.</h2>

		{#if featured}
			<section class="featured-award" class:show={phase >= 2} style="--accent:{accentColor(featured.accent)}">
				{#if featured.imageUrl}
					<div class="award-image-wrap">
						<img src="/api/proxy-image?url={encodeURIComponent(featured.imageUrl)}" alt="" />
					</div>
				{/if}
				<div class="award-copy">
					<span class="category">{featured.category}</span>
					<strong class="award-title">{featured.title}</strong>
					<p>{featured.subtitle}</p>
				</div>
				<div class="award-value font-display">{featured.value}</div>
			</section>
		{/if}

		<div class="award-grid">
			{#each remaining as award, index}
				<section
					class="award-tile"
					class:show={phase >= 3 + index}
					style="--accent:{accentColor(award.accent)}; transition-delay:{index * 80}ms"
				>
					<div class="tile-topline">
						<span class="tile-category">{award.category}</span>
						<span class="tile-value font-mono">{award.value}</span>
					</div>
					<strong>{award.title}</strong>
					<p>{award.subtitle}</p>
				</section>
			{/each}
		</div>

		<div class="citation" class:show={phase >= 5}>
			<span>{UNICODE.diamond}</span>
			compiled from {stats.totalPlays.toLocaleString()} plays across {stats.activeDays} active days
		</div>
	</div>
</div>

<style>
	.awards-card {
		padding: 2rem 1.25rem;
		opacity: 0;
		transition: opacity 0.5s ease;
	}

	.awards-card.visible { opacity: 1; }

	.share-container {
		position: absolute;
		top: 1.5rem;
		right: 1.5rem;
		z-index: 50;
	}

	:global(.snapshot-mode) .share-container { display: none !important; }

	.spotlight {
		position: absolute;
		width: 46vw;
		height: 46vw;
		max-width: 520px;
		max-height: 520px;
		border-radius: 50%;
		filter: blur(70px);
		opacity: 0.18;
		pointer-events: none;
	}

	.spotlight.one { left: -12%; top: -10%; background: var(--accent-gold); }
	.spotlight.two { right: -14%; bottom: -15%; background: var(--accent-rose); }

	.content {
		position: relative;
		z-index: 2;
		width: min(100%, 500px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.1rem;
	}

	.kicker {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.68rem;
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: var(--accent-gold);
		opacity: 0;
		transform: translateY(-12px);
		transition: all 0.55s var(--ease-cinema);
	}

	.kicker.show { opacity: 1; transform: translateY(0); }

	.title {
		margin: 0 0 0.35rem;
		font-size: clamp(1.75rem, 7vw, 3.4rem);
		line-height: 0.98;
		text-align: center;
		opacity: 0;
		transform: translateY(16px);
		transition: all 0.65s var(--ease-cinema);
	}

	.title.show { opacity: 1; transform: translateY(0); }

	.featured-award {
		position: relative;
		width: 100%;
		min-height: 148px;
		display: grid;
		grid-template-columns: 76px 1fr auto;
		align-items: center;
		gap: 1rem;
		padding: 1rem;
		border-radius: 28px;
		background:
			linear-gradient(135deg, color-mix(in srgb, var(--accent) 18%, transparent), rgba(255,255,255,0.035)),
			rgba(255,255,255,0.04);
		border: 1px solid color-mix(in srgb, var(--accent) 34%, transparent);
		box-shadow: 0 22px 52px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.1);
		opacity: 0;
		transform: translateY(24px) scale(0.96);
		transition: all 0.7s var(--ease-cinema);
		overflow: hidden;
	}

	.featured-award::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(110deg, transparent 20%, rgba(255,255,255,0.12) 48%, transparent 72%);
		transform: translateX(-120%);
		animation: sweep 3.8s ease-in-out 1.2s infinite;
		pointer-events: none;
	}

	@keyframes sweep {
		0%, 45% { transform: translateX(-120%); }
		75%, 100% { transform: translateX(120%); }
	}

	.featured-award.show { opacity: 1; transform: translateY(0) scale(1); }

	.award-image-wrap {
		width: 76px;
		aspect-ratio: 2/3;
		border-radius: 14px;
		overflow: hidden;
		box-shadow: 0 12px 28px rgba(0,0,0,0.38);
		transform: rotate(-3deg);
	}

	.award-image-wrap img { width: 100%; height: 100%; object-fit: cover; }

	.award-copy { min-width: 0; text-align: left; }
	.category { display: block; margin-bottom: 0.28rem; font-family: "JetBrains Mono", monospace; font-size: 0.62rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }
	.award-title { display: block; color: white; font-size: clamp(1rem, 4vw, 1.35rem); line-height: 1.15; }
	.award-copy p { margin: 0.35rem 0 0; font-size: 0.77rem; line-height: 1.35; color: rgba(255,255,255,0.56); }
	.award-value { padding-right: 0.2rem; font-size: clamp(1.7rem, 7vw, 2.7rem); color: var(--accent); text-shadow: 0 0 28px color-mix(in srgb, var(--accent) 45%, transparent); }

	.award-grid {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}

	.award-tile {
		min-height: 116px;
		padding: 0.9rem;
		border-radius: 20px;
		background: rgba(255,255,255,0.045);
		border: 1px solid rgba(255,255,255,0.085);
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.06);
		opacity: 0;
		transform: translateY(18px);
		transition: all 0.55s var(--ease-cinema);
	}

	.award-tile.show { opacity: 1; transform: translateY(0); }

	.tile-topline { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.6rem; }
	.tile-category { font-family: "JetBrains Mono", monospace; font-size: 0.56rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
	.tile-value { font-size: 0.95rem; font-weight: 700; color: white; }
	.award-tile strong { display: block; font-size: 0.92rem; line-height: 1.2; color: white; }
	.award-tile p { margin: 0.35rem 0 0; color: rgba(255,255,255,0.5); font-size: 0.7rem; line-height: 1.32; }

	.citation {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.64rem;
		color: rgba(255,255,255,0.42);
		opacity: 0;
		transition: opacity 0.5s ease;
	}

	.citation.show { opacity: 1; }
	.citation span { color: var(--accent-primary); }

	@media (max-width: 500px) {
		.content { gap: 0.85rem; }
		.featured-award {
			grid-template-columns: 58px 1fr;
			min-height: 128px;
			padding: 0.85rem;
		}
		.award-image-wrap { width: 58px; border-radius: 11px; }
		.award-value {
			grid-column: 1 / -1;
			justify-self: end;
			margin-top: -1rem;
			font-size: 1.8rem;
		}
		.award-grid { gap: 0.55rem; }
		.award-tile { min-height: 104px; padding: 0.72rem; }
		.citation { text-align: center; font-size: 0.57rem; }
	}
</style>
