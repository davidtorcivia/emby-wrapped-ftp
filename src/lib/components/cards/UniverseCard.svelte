<script lang="ts">
	import { onMount } from "svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import { UNICODE } from "$lib/utils/format";
	import type { UserStats, TopItem } from "$lib/server/stats";

	export let stats: UserStats;

	let visible = false;
	let phase = 0;
	let imageErrors = new Set<string>();

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[0, 450, 1100, 1800, 2500].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});

	$: show = stats.topShows[0];
	$: movie = stats.topMovies[0];
	$: orbiting = [...stats.topShows.slice(1, 4), ...stats.topMovies.slice(1, 4)].filter(Boolean);
	$: dominantTitle = (show?.minutes || 0) >= (movie?.minutes || 0) ? show?.name : movie?.name;
	$: orbitItems = orbiting.map((item, index) => {
		const angle = (index / Math.max(1, orbiting.length)) * 360 + 24;
		const radius = index % 2 === 0 ? 43 : 34;
		const radians = ((angle - 90) * Math.PI) / 180;
		return {
			item,
			x: 50 + radius * Math.cos(radians),
			y: 50 + radius * Math.sin(radians),
			delay: index * 0.35
		};
	});

	function proxied(item: TopItem | undefined): string {
		if (!item) return "";
		return `/api/proxy-image?url=${encodeURIComponent(item.tmdbImageUrl || item.imageUrl)}`;
	}

	function markError(id: string) {
		imageErrors = new Set([...imageErrors, id]);
	}

	function fallbackGradient(name: string): string {
		let hash = 0;
		for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
		return `linear-gradient(135deg, hsl(${Math.abs(hash % 360)}, 82%, 32%), hsl(${Math.abs((hash + 70) % 360)}, 76%, 20%))`;
	}
</script>

<div class="card-base universe-card" class:visible id="universe-card">
	<div class="share-container">
		<ShareButton targetId="universe-card" fileName="emby-wrapped-universe.png" />
	</div>

	<div class="cosmos" aria-hidden="true">
		{#each Array(42) as _, i}
			<span
				class="star"
				style="left:{(i * 37) % 100}%; top:{(i * 53) % 100}%; animation-delay:{(i % 9) * 0.45}s; opacity:{0.2 + (i % 4) * 0.16}"
			></span>
		{/each}
		<div class="gravity-ring ring-one"></div>
		<div class="gravity-ring ring-two"></div>
	</div>

	<div class="content">
		<div class="kicker" class:show={phase >= 1}>
			<span>{UNICODE.sparkle}</span>
			<span>What pulled you in</span>
			<span>{UNICODE.sparkle}</span>
		</div>

		<div class="universe-stage" class:show={phase >= 2}>
			<div class="orbit-layer" aria-hidden="true">
				{#each orbitItems as orbit}
					<div
						class="orbit-item"
						style="left:{orbit.x}%; top:{orbit.y}%; animation-delay:{orbit.delay}s"
					>
						{#if !imageErrors.has(orbit.item.id)}
							<img src={proxied(orbit.item)} alt="" on:error={() => markError(orbit.item.id)} />
						{:else}
							<div class="mini-fallback" style="background:{fallbackGradient(orbit.item.name)}"></div>
						{/if}
					</div>
				{/each}
			</div>

			{#if show}
				<div class="champion champion-show">
					<div class="poster-shell">
						{#if !imageErrors.has(show.id)}
							<img src={proxied(show)} alt={show.name} on:error={() => markError(show.id)} />
						{:else}
							<div class="poster-fallback" style="background:{fallbackGradient(show.name)}">{show.name.charAt(0)}</div>
						{/if}
					</div>
					<div class="champion-copy">
						<span class="eyebrow">top series</span>
						<strong>{show.name}</strong>
						<span>{Math.round(show.minutes / 60)} hours</span>
					</div>
				</div>
			{/if}

			{#if movie}
				<div class="champion champion-movie">
					<div class="poster-shell">
						{#if !imageErrors.has(movie.id)}
							<img src={proxied(movie)} alt={movie.name} on:error={() => markError(movie.id)} />
						{:else}
							<div class="poster-fallback" style="background:{fallbackGradient(movie.name)}">{movie.name.charAt(0)}</div>
						{/if}
					</div>
					<div class="champion-copy right">
						<span class="eyebrow">top film</span>
						<strong>{movie.name}</strong>
						<span>{Math.round(movie.minutes / 60)} hours</span>
					</div>
				</div>
			{/if}
		</div>

		<div class="obsession-panel" class:show={phase >= 4}>
			<div class="obsession-core">
				<span class="obsession-value font-display">
					{#if phase >= 3}<AnimatedNumber value={stats.obsessionIndex} duration={1600} />{:else}0{/if}%
				</span>
				<span class="obsession-label">share of year</span>
			</div>
			<p>
				{stats.obsessionIndex}% of your viewing belonged to {dominantTitle}.
			</p>
			<div class="micro-stats">
				<span><b>{stats.totalPlays.toLocaleString()}</b> plays</span>
				<span><b>{stats.uniqueItems.toLocaleString()}</b> unique titles</span>
				<span><b>{stats.rewatchedItems.toLocaleString()}</b> rewatched</span>
			</div>
		</div>
	</div>
</div>

<style>
	.universe-card {
		padding: 2rem 1.25rem;
		opacity: 0;
		transition: opacity 0.5s ease;
	}

	.universe-card.visible { opacity: 1; }

	.share-container {
		position: absolute;
		top: 1.5rem;
		right: 1.5rem;
		z-index: 60;
	}

	:global(.snapshot-mode) .share-container { display: none !important; }

	.cosmos {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.star {
		position: absolute;
		width: 2px;
		height: 2px;
		border-radius: 50%;
		background: white;
		box-shadow: 0 0 8px rgba(255,255,255,0.9);
		animation: twinkle 3.8s ease-in-out infinite;
	}

	@keyframes twinkle {
		0%,100% { transform: scale(0.65); opacity: 0.15; }
		50% { transform: scale(1.35); opacity: 0.8; }
	}

	.gravity-ring {
		position: absolute;
		left: 50%;
		top: 44%;
		border: 1px solid rgba(0, 229, 255, 0.14);
		border-radius: 50%;
		transform: translate(-50%, -50%) rotateX(68deg);
		filter: blur(0.2px);
	}

	.ring-one { width: min(82vw, 560px); height: min(82vw, 560px); animation: ringSpin 22s linear infinite; }
	.ring-two { width: min(96vw, 680px); height: min(96vw, 680px); border-color: rgba(255, 77, 141, 0.11); animation: ringSpin 32s linear infinite reverse; }

	@keyframes ringSpin {
		to { transform: translate(-50%, -50%) rotateX(68deg) rotateZ(360deg); }
	}

	.content {
		position: relative;
		z-index: 2;
		width: min(100%, 520px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.25rem;
	}

	.kicker {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.72rem;
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: rgba(255,255,255,0.55);
		opacity: 0;
		transform: translateY(-14px);
		transition: all 0.65s var(--ease-cinema);
	}

	.kicker.show { opacity: 1; transform: translateY(0); }
	.kicker span:first-child, .kicker span:last-child { color: var(--accent-primary); }

	.universe-stage {
		position: relative;
		width: min(88vw, 430px);
		height: clamp(260px, 54vh, 380px);
		opacity: 0;
		transform: scale(0.88);
		filter: blur(8px);
		transition: all 0.9s var(--ease-cinema);
	}

	.universe-stage.show { opacity: 1; transform: scale(1); filter: blur(0); }

	.orbit-layer {
		position: absolute;
		inset: 0;
		animation: slowRotate 28s linear infinite;
	}

	@keyframes slowRotate { to { transform: rotate(360deg); } }

	.orbit-item {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 42px;
		aspect-ratio: 2/3;
		transform: translate(-50%, -50%);
		opacity: 0;
		animation: orbitIn 0.8s var(--ease-cinema) forwards;
		filter: drop-shadow(0 10px 16px rgba(0,0,0,0.45));
	}

	@keyframes orbitIn {
		from { opacity: 0; scale: 0.4; }
		to { opacity: 0.82; scale: 1; }
	}

	.orbit-item img, .mini-fallback {
		width: 100%;
		height: 100%;
		object-fit: cover;
		border-radius: 7px;
		border: 1px solid rgba(255,255,255,0.18);
	}

	.champion {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
		z-index: 4;
		width: 47%;
	}

	.champion-show { left: 0; bottom: 0.35rem; transform: rotate(-4deg); }
	.champion-movie { right: 0; top: 0.35rem; transform: rotate(4deg); }

	.poster-shell {
		width: clamp(112px, 30vw, 158px);
		aspect-ratio: 2/3;
		border-radius: 20px;
		padding: 3px;
		background: linear-gradient(145deg, rgba(0,229,255,0.82), rgba(168,85,247,0.72), rgba(255,77,141,0.78));
		box-shadow: 0 26px 70px rgba(0,0,0,0.55), 0 0 54px rgba(0,229,255,0.14);
	}

	.champion-movie .poster-shell {
		background: linear-gradient(145deg, rgba(255,209,102,0.8), rgba(255,77,141,0.72), rgba(168,85,247,0.76));
	}

	.poster-shell img, .poster-fallback {
		width: 100%;
		height: 100%;
		object-fit: cover;
		border-radius: 17px;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 3rem;
		font-weight: 800;
		color: rgba(255,255,255,0.7);
	}

	.champion-copy {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.18rem;
		max-width: 150px;
		padding: 0.35rem 0.55rem;
		text-align: center;
		border-radius: 12px;
		background: rgba(3, 7, 18, 0.68);
		backdrop-filter: blur(10px);
		border: 1px solid rgba(255,255,255,0.08);
	}

	.champion-copy.right { text-align: center; }
	.champion-copy .eyebrow { font-size: 0.57rem; text-transform: uppercase; letter-spacing: 0.16em; color: var(--accent-primary); }
	.champion-copy strong { font-size: 0.88rem; line-height: 1.16; color: white; }
	.champion-copy span:last-child { font-size: 0.7rem; color: rgba(255,255,255,0.52); }

	.obsession-panel {
		width: 100%;
		padding: 1rem 1.15rem;
		border-radius: 24px;
		background: linear-gradient(135deg, rgba(255,255,255,0.085), rgba(255,255,255,0.028));
		border: 1px solid rgba(255,255,255,0.1);
		backdrop-filter: blur(20px) saturate(1.2);
		text-align: center;
		opacity: 0;
		transform: translateY(24px);
		transition: all 0.7s var(--ease-cinema);
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.1), 0 18px 48px rgba(0,0,0,0.28);
	}

	.obsession-panel.show { opacity: 1; transform: translateY(0); }

	.obsession-core { display: flex; align-items: baseline; justify-content: center; gap: 0.6rem; }
	.obsession-value { font-size: clamp(2.5rem, 11vw, 4.6rem); line-height: 0.95; background: linear-gradient(110deg, var(--accent-primary), var(--accent-violet), var(--accent-rose)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
	.obsession-label { font-size: 0.68rem; color: rgba(255,255,255,0.48); text-transform: uppercase; letter-spacing: 0.16em; }
	.obsession-panel p { margin: 0.45rem 0 0.75rem; color: rgba(255,255,255,0.68); font-size: 0.86rem; line-height: 1.45; }

	.micro-stats { display: flex; justify-content: center; gap: 1rem; flex-wrap: wrap; font-size: 0.72rem; color: rgba(255,255,255,0.48); }
	.micro-stats b { color: white; font-family: "JetBrains Mono", monospace; }

	@media (max-width: 520px) {
		.universe-stage { height: 310px; }
		.champion-show { bottom: 2rem; }
		.champion-movie { top: 1rem; }
		.poster-shell { width: 108px; border-radius: 16px; }
		.champion-copy { max-width: 92px; }
		.orbit-item { width: 32px; }
		.micro-stats { gap: 0.7rem; }
	}
</style>
