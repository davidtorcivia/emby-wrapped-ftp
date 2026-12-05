<script lang="ts">
	import { onMount } from "svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import {
		formatDuration,
	} from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";
	import ShareButton from "../ui/ShareButton.svelte";

	export let stats: UserStats;

	let visible = false;
	let phase = 0; // 0=hidden, 1=lead, 2=number, 3=breakdown, 4=comparison, 5=counts

	$: duration = formatDuration(stats.totalMinutes);

	onMount(() => {
		setTimeout(() => {
			visible = true;
			startNarrative();
		}, 100);
	});

	// Re-add startNarrative function as it's used in onMount and phase is used in HTML
	function startNarrative() {
		const timeline = [
			{ phase: 1, delay: 0 }, // "You watched"
			{ phase: 2, delay: 250 }, // Big number
			{ phase: 3, delay: 750 }, // Hours/minutes breakdown
			{ phase: 4, delay: 1200 }, // Comparison
			{ phase: 5, delay: 1650 }, // Movies/episodes/shows
		];

		timeline.forEach(({ phase: p, delay }) => {
			setTimeout(() => {
				phase = p;
			}, delay);
		});
	}
</script>

<div class="card-base" class:visible id="total-time-card">
	<!-- Background gradient -->
	<div class="bg-gradient"></div>

	{#if visible}
		<div class="share-container">
			<ShareButton
				targetId="total-time-card"
				fileName="emby-wrapped-time.png"
			/>
		</div>
	{/if}

	<div class="card-content">
		<!-- Phase 1: Lead -->

		<!-- Phase 2: Big Number -->
		<div class="big-number" class:show={phase >= 2}>
			{#if duration.days > 0}
				<span class="number font-display">
					<AnimatedNumber value={duration.days} duration={2500} />
				</span>
				<span class="unit">{duration.days === 1 ? "DAY" : "DAYS"}</span>
				<span class="exact font-mono">{duration.hours}h {duration.minutes}m</span>
			{:else if duration.hours > 0}
				<span class="number font-display">
					<AnimatedNumber value={duration.hours} duration={2000} />
				</span>
				<span class="unit">{duration.hours === 1 ? "HOUR" : "HOURS"}</span>
				{#if duration.minutes > 0}<span class="exact font-mono">{duration.minutes}m</span>{/if}
			{:else}
				<span class="number font-display">
					<AnimatedNumber value={duration.minutes} duration={2000} />
				</span>
				<span class="unit">{duration.minutes === 1 ? "MINUTE" : "MINUTES"}</span>
			{/if}
		</div>


		<div class="year-share" class:show={phase >= 3}>
			<div class="year-track"><div class="year-fill" style="width:{Math.min(100, (stats.totalMinutes / (365 * 1440)) * 100)}%"></div></div>
			<span>{((stats.totalMinutes / (365 * 1440)) * 100).toFixed(1)}% of {stats.year}</span>
		</div>

		<!-- Phase 5: Content counts -->
		<div class="content-counts" class:show={phase >= 5}>
			<div class="count-item">
				<span class="count-value font-mono">
					<AnimatedNumber
						value={stats.moviesWatched}
						duration={1500}
					/>
				</span>
				<span class="count-label">movies</span>
			</div>
			<div class="count-item">
				<span class="count-value font-mono">
					<AnimatedNumber
						value={stats.episodesWatched}
						duration={1800}
					/>
				</span>
				<span class="count-label">episodes</span>
			</div>
			<div class="count-item">
				<span class="count-value font-mono">
					<AnimatedNumber value={stats.uniqueShows} duration={1600} />
				</span>
				<span class="count-label">shows</span>
			</div>
		</div>

		{#if stats.liveTvMinutes >= 60}
			<p class="live-tv font-mono" class:show={phase >= 5}>
				+ {Math.round(stats.liveTvMinutes / 60).toLocaleString()} hours of live TV
			</p>
		{/if}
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
		padding: 2rem;
		text-align: center;
		opacity: 0;
		transition: opacity 0.4s ease;
	}

	.card-base.visible {
		opacity: 1;
	}

	.bg-gradient {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse at center,
			rgba(0, 229, 255, 0.12) 0%,
			transparent 60%
		);
		pointer-events: none;
	}

	.card-content {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}
	.big-number, .year-share, .content-counts, .live-tv {
		opacity: 0;
		transform: translateY(20px);
		transition: all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.big-number.show, .year-share.show, .content-counts.show, .live-tv.show {
		opacity: 1;
		transform: translateY(0);
	}

	/* Big number gets special treatment */
	.big-number {
		transform: translateY(30px) scale(0.8);
	}

	.big-number.show {
		transform: translateY(0) scale(1);
	}

	.big-number {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin: 0.5rem 0;
	}

	.number {
		font-size: clamp(5rem, 20vw, 10rem);
		font-weight: 700;
		line-height: 1;
		background: linear-gradient(
			135deg,
			#00e5ff 0%,
			#67e8f9 50%,
			#6366f1 100%
		);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}

	.share-container {
		position: absolute;
		top: 1.5rem;
		right: 1.5rem;
		z-index: 50;
		animation: fadeIn 0.5s ease 1s backwards;
	}

	.unit {
		font-size: 1.5rem;
		font-weight: 600;
		color: rgba(255, 255, 255, 0.5);
		letter-spacing: 0.3em;
		margin-top: 0.5rem;
	}

	.exact { display: block; margin-top: 0.35rem; font-size: clamp(1rem, 3vw, 1.5rem); color: rgba(255,255,255,0.58); }
	.year-share { width:min(100%,380px); display:flex; flex-direction:column; gap:0.55rem; align-items:center; color:rgba(255,255,255,0.58); font-family:"JetBrains Mono",monospace; font-size:0.68rem; }
	.year-track { width:100%; height:5px; border-radius:99px; background:rgba(255,255,255,0.09); overflow:hidden; }
	.year-fill { height:100%; border-radius:inherit; background:linear-gradient(90deg,var(--accent-primary),var(--accent-violet)); box-shadow:0 0 18px rgba(0,229,255,0.28); }

	.content-counts {
		display: flex;
		gap: 2rem;
		margin-top: 2rem;
	}

	.count-item {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.count-value {
		font-size: 1.5rem;
		font-weight: 700;
		color: white;
	}

	.count-label {
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.5);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.live-tv {
		margin-top: 1.5rem;
		font-size: 0.875rem;
		color: rgba(255, 255, 255, 0.75);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	/* Snapshot Overrides */
	:global(.snapshot-mode) .share-container {
		display: none !important;
	}

	:global(.snapshot-mode) .number {
		background: none !important;
		-webkit-text-fill-color: initial !important;
		color: white !important; /* Fallback to solid white for readabilty */
	}
</style>
