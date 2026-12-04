<script lang="ts">
	import { onMount } from "svelte";
	import { UNICODE } from "$lib/utils/format";
	import { WRAPPED_TAGLINE } from "$lib/config";
	import type { UserStats } from "$lib/server/stats";
	import ShareButton from "../ui/ShareButton.svelte";

	export let stats: UserStats;
	export let serverName: string;
	export let userImageUrl: string | null;

	let visible = false;
	let phase = 0;

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[100, 850, 1650, 2450].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});
</script>

<div class="card-base intro-card" class:visible id="intro-card">
	<div class="share-container">
		<ShareButton targetId="intro-card" fileName="emby-wrapped-intro.png" />
	</div>

	<div class="cinema-light one"></div>
	<div class="cinema-light two"></div>
	<div class="horizon"></div>

	<div class="intro-content">
		<div class="kicker" class:show={phase >= 1}>
			<span>{UNICODE.diamond}</span>
			<span>{serverName}</span>
			<span>{UNICODE.diamond}</span>
		</div>

		<div class="year-lockup" class:show={phase >= 1}>
			<div class="year-shadow" aria-hidden="true">{stats.year}</div>
			<h1 class="year font-display">{stats.year}</h1>
			<div class="wrapped-label">
				<span class="line"></span>
				<span>WRAPPED</span>
				<span class="line"></span>
			</div>
		</div>

		<p class="tagline" class:show={phase >= 2}>{WRAPPED_TAGLINE}</p>

		<div class="profile-reveal" class:show={phase >= 3}>
			<div class="profile-orbit">
				<div class="profile-ring">
					{#if userImageUrl}
						<img src={userImageUrl} alt={stats.username} />
					{:else}
						<div class="profile-fallback">{stats.username.charAt(0).toUpperCase()}</div>
					{/if}
				</div>
			</div>
			<div class="name-block">
				<span class="prepared">prepared for</span>
				<h2 class="username font-display">{stats.username}</h2>
			</div>
		</div>

		<div class="ready" class:show={phase >= 4}>
			<span>{Math.round(stats.totalMinutes / 60).toLocaleString()} hours distilled into one story</span>
			<div class="scroll-cue">{UNICODE.triangleDown}</div>
		</div>
	</div>
</div>

<style>
	.intro-card {
		opacity: 0;
		transition: opacity 0.7s ease;
	}

	.intro-card.visible { opacity: 1; }

	.share-container {
		position: absolute;
		top: 1.5rem;
		right: 1.5rem;
		z-index: 60;
	}

	:global(.snapshot-mode) .share-container { display: none !important; }

	.cinema-light {
		position: absolute;
		width: 54vw;
		height: 54vw;
		max-width: 680px;
		max-height: 680px;
		border-radius: 50%;
		filter: blur(78px);
		opacity: 0.2;
		pointer-events: none;
		mix-blend-mode: screen;
	}

	.cinema-light.one {
		left: -18%;
		top: -20%;
		background: var(--accent-primary);
		animation: lightDrift 12s ease-in-out infinite alternate;
	}

	.cinema-light.two {
		right: -18%;
		bottom: -22%;
		background: var(--accent-rose);
		animation: lightDrift 14s ease-in-out infinite alternate-reverse;
	}

	@keyframes lightDrift {
		from { transform: translate3d(0,0,0) scale(1); }
		to { transform: translate3d(8%,5%,0) scale(1.18); }
	}

	.horizon {
		position: absolute;
		left: 50%;
		bottom: 18%;
		width: 130vw;
		height: 34vh;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at center, rgba(0,229,255,0.12) 0%, rgba(168,85,247,0.06) 42%, transparent 72%);
		filter: blur(18px);
		pointer-events: none;
	}

	.intro-content {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: min(100%, 560px);
		text-align: center;
	}

	.kicker {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		margin-bottom: 1rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.68rem;
		letter-spacing: 0.28em;
		text-transform: uppercase;
		color: rgba(255,255,255,0.52);
		opacity: 0;
		transform: translateY(-14px);
		transition: all 0.7s var(--ease-cinema);
	}

	.kicker span:first-child,
	.kicker span:last-child { color: var(--accent-primary); }

	.kicker.show { opacity: 1; transform: translateY(0); }

	.year-lockup {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		opacity: 0;
		transform: scale(0.82) translateY(30px);
		filter: blur(10px);
		transition: all 1.05s var(--ease-cinema);
	}

	.year-lockup.show {
		opacity: 1;
		transform: scale(1) translateY(0);
		filter: blur(0);
	}

	.year {
		position: relative;
		z-index: 2;
		margin: 0;
		font-size: clamp(4.7rem, 23vw, 10.8rem);
		font-weight: 800;
		line-height: 0.82;
		letter-spacing: -0.075em;
		background:
			linear-gradient(115deg, #ffffff 0%, #8beeff 24%, #c9a5ff 52%, #ff8abd 76%, #fff0c4 100%);
		background-size: 220% 100%;
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		animation: chromaticSlide 7s ease-in-out infinite alternate;
		filter: drop-shadow(0 0 34px rgba(0,229,255,0.18));
	}

	.year-shadow {
		position: absolute;
		top: 0.06em;
		left: 0.04em;
		z-index: 1;
		font-family: "Unbounded", sans-serif;
		font-size: clamp(4.7rem, 23vw, 10.8rem);
		font-weight: 800;
		line-height: 0.82;
		letter-spacing: -0.075em;
		color: transparent;
		-webkit-text-stroke: 1px rgba(255,255,255,0.12);
		transform: translateX(0.04em);
	}

	@keyframes chromaticSlide {
		from { background-position: 0% 50%; }
		to { background-position: 100% 50%; }
	}

	.wrapped-label {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		margin-top: 1rem;
		font-family: "JetBrains Mono", monospace;
		font-size: clamp(0.72rem, 2vw, 0.9rem);
		font-weight: 600;
		letter-spacing: 0.62em;
		margin-left: 0.62em;
		color: rgba(255,255,255,0.78);
	}

	.wrapped-label .line {
		width: clamp(34px, 9vw, 78px);
		height: 1px;
		background: linear-gradient(90deg, transparent, rgba(0,229,255,0.75), transparent);
	}

	.tagline {
		max-width: 430px;
		margin: 1.7rem 0 0;
		font-size: clamp(0.85rem, 2.5vw, 1rem);
		line-height: 1.55;
		color: rgba(255,255,255,0.58);
		opacity: 0;
		transform: translateY(16px);
		transition: all 0.75s var(--ease-cinema);
	}

	.tagline.show { opacity: 1; transform: translateY(0); }

	.profile-reveal {
		display: flex;
		align-items: center;
		gap: 1.1rem;
		margin-top: 2rem;
		padding: 0.65rem 1.1rem 0.65rem 0.7rem;
		border-radius: 999px;
		background: linear-gradient(135deg, rgba(255,255,255,0.09), rgba(255,255,255,0.032));
		border: 1px solid rgba(255,255,255,0.1);
		backdrop-filter: blur(18px) saturate(1.2);
		box-shadow: 0 18px 42px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.09);
		opacity: 0;
		transform: translateY(20px) scale(0.92);
		transition: all 0.75s var(--ease-cinema);
	}

	.profile-reveal.show { opacity: 1; transform: translateY(0) scale(1); }

	.profile-orbit {
		padding: 3px;
		border-radius: 50%;
		background: conic-gradient(from 0deg, var(--accent-primary), var(--accent-violet), var(--accent-rose), var(--accent-gold), var(--accent-primary));
		animation: rotateHue 5s linear infinite;
	}

	@keyframes rotateHue { to { transform: rotate(360deg); } }

	.profile-ring {
		width: 58px;
		height: 58px;
		border-radius: 50%;
		overflow: hidden;
		border: 3px solid #070a14;
		background: #101423;
		animation: counterRotate 5s linear infinite;
	}

	@keyframes counterRotate { to { transform: rotate(-360deg); } }

	.profile-ring img, .profile-fallback {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 1.45rem;
		font-weight: 800;
		color: white;
	}

	.name-block { text-align: left; }
	.prepared { display: block; font-family: "JetBrains Mono", monospace; font-size: 0.58rem; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(255,255,255,0.42); }
	.username { margin: 0.12rem 0 0; font-size: clamp(1.2rem, 5vw, 1.85rem); line-height: 1; color: white; }

	.ready {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.85rem;
		margin-top: 2.4rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.66rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: rgba(255,255,255,0.42);
		opacity: 0;
		transition: opacity 0.75s ease;
	}

	.ready.show { opacity: 1; }
	.scroll-cue { color: var(--accent-primary); animation: cue 1.8s ease-in-out infinite; font-size: 1rem; }

	@keyframes cue {
		0%,100% { transform: translateY(0); opacity: 0.35; }
		50% { transform: translateY(6px); opacity: 1; }
	}

	@media (max-width: 520px) {
		.profile-reveal { gap: 0.8rem; margin-top: 1.55rem; }
		.profile-ring { width: 50px; height: 50px; }
		.ready { margin-top: 1.7rem; font-size: 0.57rem; }
	}
</style>
