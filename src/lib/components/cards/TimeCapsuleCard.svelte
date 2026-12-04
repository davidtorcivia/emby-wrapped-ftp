<script lang="ts">
	import { onMount } from "svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import { UNICODE, formatDate } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	let visible = false;
	let phase = 0;

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[0, 400, 950, 1500, 2150].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});

	$: biggestDayLabel = stats.biggestDay ? formatDate(stats.biggestDay.date) : "—";
	$: firstName = stats.firstWatch?.name.split(" - ")[0] || stats.firstWatch?.name || "Unknown";
	$: lastName = stats.lastWatch?.name.split(" - ")[0] || stats.lastWatch?.name || "Unknown";
</script>

<div class="card-base capsule-card" class:visible id="capsule-card">
	<div class="share-container">
		<ShareButton targetId="capsule-card" fileName="emby-wrapped-time-capsule.png" />
	</div>

	<div class="capsule-beam" aria-hidden="true"></div>

	<div class="content">
		<div class="kicker" class:show={phase >= 1}>
			<span>{UNICODE.triangleUp}</span>
			<span>time capsule</span>
			<span>{UNICODE.triangleDown}</span>
		</div>

		<h2 class="title font-display" class:show={phase >= 1}>The shape of your year</h2>

		<div class="hero-metrics" class:show={phase >= 2}>
			<div class="hero-metric primary">
				<span class="metric-value font-display">
					{#if phase >= 2}<AnimatedNumber value={stats.activeDays} duration={1400} />{:else}0{/if}
				</span>
				<span class="metric-label">active days</span>
				<p>You showed up for stories on {stats.activeDays} different days.</p>
			</div>
			<div class="hero-metric">
				<span class="metric-value font-display">
					{#if phase >= 2}<AnimatedNumber value={stats.longestStreak} duration={1200} />{:else}0{/if}
				</span>
				<span class="metric-label">day streak</span>
				<p>Your longest unbroken ritual.</p>
			</div>
		</div>

		<div class="detail-grid" class:show={phase >= 3}>
			<div class="detail-card biggest">
				<span class="detail-label">biggest single day</span>
				<strong>{stats.biggestDay ? Math.round(stats.biggestDay.minutes / 60) : 0} hours</strong>
				<span class="detail-copy">{biggestDayLabel}</span>
			</div>
			<div class="detail-card">
				<span class="detail-label">average active day</span>
				<strong>{Math.round(stats.averageMinutesPerActiveDay / 60 * 10) / 10}h</strong>
				<span class="detail-copy">when you pressed play</span>
			</div>
			<div class="detail-card">
				<span class="detail-label">weekend share</span>
				<strong>{stats.weekendPercentage}%</strong>
				<span class="detail-copy">of total viewing</span>
			</div>
		</div>

		<div class="timeline" class:show={phase >= 4}>
			<div class="timeline-node first">
				<span class="node-label">first signal</span>
				<strong>{firstName}</strong>
				<span class="node-date">{stats.firstWatch ? formatDate(stats.firstWatch.date) : ""}</span>
			</div>
			<div class="timeline-line">
				<span>{stats.totalPlays.toLocaleString()} plays</span>
			</div>
			<div class="timeline-node last">
				<span class="node-label">final frame</span>
				<strong>{lastName}</strong>
				<span class="node-date">{stats.lastWatch ? formatDate(stats.lastWatch.date) : ""}</span>
			</div>
		</div>

		<div class="capsule-note" class:show={phase >= 5}>
			{UNICODE.diamond} proof that a year is not just time passing — it is attention choosing a shape
		</div>
	</div>
</div>

<style>
	.capsule-card {
		padding: 2rem 1.25rem;
		opacity: 0;
		transition: opacity 0.5s ease;
	}

	.capsule-card.visible { opacity: 1; }
	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 50; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	.capsule-beam {
		position: absolute;
		left: 50%;
		top: -20%;
		width: 1px;
		height: 140%;
		background: linear-gradient(180deg, transparent, rgba(0,229,255,0.45), rgba(255,77,141,0.35), transparent);
		box-shadow: 0 0 32px rgba(0,229,255,0.32);
		opacity: 0.65;
		pointer-events: none;
	}

	.content {
		position: relative;
		z-index: 2;
		width: min(100%, 470px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
	}

	.kicker, .title, .hero-metrics, .detail-grid, .timeline, .capsule-note {
		opacity: 0;
		transform: translateY(18px);
		transition: all 0.62s var(--ease-cinema);
	}

	.kicker.show, .title.show, .hero-metrics.show, .detail-grid.show, .timeline.show, .capsule-note.show {
		opacity: 1;
		transform: translateY(0);
	}

	.kicker {
		display: flex;
		gap: 0.7rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.68rem;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: var(--accent-primary);
	}

	.title {
		margin: 0;
		font-size: clamp(1.55rem, 6vw, 2.9rem);
		line-height: 1;
		text-align: center;
	}

	.hero-metrics {
		width: 100%;
		display: grid;
		grid-template-columns: 1.25fr 1fr;
		gap: 0.75rem;
	}

	.hero-metric {
		position: relative;
		padding: 1rem;
		border-radius: 24px;
		background: rgba(255,255,255,0.045);
		border: 1px solid rgba(255,255,255,0.08);
		overflow: hidden;
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.07);
	}

	.hero-metric.primary {
		background: linear-gradient(135deg, rgba(0,229,255,0.11), rgba(168,85,247,0.08));
		border-color: rgba(0,229,255,0.18);
	}

	.metric-value {
		display: block;
		font-size: clamp(2.7rem, 11vw, 4.8rem);
		line-height: 0.9;
		background: linear-gradient(120deg, white, #8beeff 46%, #d9b6ff);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}

	.metric-label {
		display: block;
		margin-top: 0.35rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.62rem;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: rgba(255,255,255,0.47);
	}

	.hero-metric p {
		margin: 0.55rem 0 0;
		font-size: 0.72rem;
		line-height: 1.35;
		color: rgba(255,255,255,0.54);
	}

	.detail-grid {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.65rem;
	}

	.detail-card {
		padding: 0.85rem 0.75rem;
		border-radius: 18px;
		background: rgba(255,255,255,0.038);
		border: 1px solid rgba(255,255,255,0.07);
		text-align: center;
	}

	.detail-card.biggest { border-color: rgba(255,209,102,0.2); background: rgba(255,209,102,0.055); }
	.detail-label { display: block; font-size: 0.54rem; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(255,255,255,0.4); }
	.detail-card strong { display: block; margin-top: 0.35rem; font-family: "JetBrains Mono", monospace; font-size: 1.05rem; color: white; }
	.detail-copy { display: block; margin-top: 0.2rem; font-size: 0.62rem; color: rgba(255,255,255,0.44); line-height: 1.25; }

	.timeline {
		width: 100%;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 0.7rem;
		padding: 0.8rem;
		border-radius: 22px;
		background: rgba(255,255,255,0.035);
		border: 1px solid rgba(255,255,255,0.07);
	}

	.timeline-node { min-width: 0; display: flex; flex-direction: column; gap: 0.22rem; }
	.timeline-node.last { text-align: right; }
	.node-label { font-family: "JetBrains Mono", monospace; font-size: 0.53rem; letter-spacing: 0.15em; text-transform: uppercase; color: var(--accent-primary); }
	.timeline-node.last .node-label { color: var(--accent-rose); }
	.timeline-node strong { color: white; font-size: 0.85rem; line-height: 1.18; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
	.node-date { font-size: 0.62rem; color: rgba(255,255,255,0.43); }

	.timeline-line {
		position: relative;
		width: 74px;
		height: 1px;
		background: linear-gradient(90deg, var(--accent-primary), var(--accent-rose));
	}
	.timeline-line::before, .timeline-line::after {
		content: "";
		position: absolute;
		top: -3px;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--accent-primary);
		box-shadow: 0 0 12px var(--accent-primary);
	}
	.timeline-line::before { left: 0; }
	.timeline-line::after { right: 0; background: var(--accent-rose); box-shadow: 0 0 12px var(--accent-rose); }
	.timeline-line span {
		position: absolute;
		left: 50%;
		top: 7px;
		transform: translateX(-50%);
		white-space: nowrap;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.52rem;
		color: rgba(255,255,255,0.44);
	}

	.capsule-note {
		max-width: 340px;
		font-size: 0.76rem;
		line-height: 1.45;
		text-align: center;
		color: rgba(255,255,255,0.52);
	}

	@media (max-width: 470px) {
		.content { gap: 0.72rem; }
		.hero-metrics { grid-template-columns: 1fr 1fr; gap: 0.55rem; }
		.hero-metric { padding: 0.78rem; border-radius: 19px; }
		.metric-value { font-size: 2.45rem; }
		.hero-metric p { font-size: 0.62rem; }
		.detail-grid { gap: 0.45rem; }
		.detail-card { padding: 0.65rem 0.45rem; border-radius: 15px; }
		.detail-card strong { font-size: 0.83rem; }
		.detail-copy { font-size: 0.53rem; }
		.timeline { grid-template-columns: 1fr; text-align: center; gap: 0.75rem; }
		.timeline-node, .timeline-node.last { text-align: center; }
		.timeline-line { width: 120px; justify-self: center; }
		.capsule-note { font-size: 0.68rem; }
	}
</style>
