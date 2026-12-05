<script lang="ts">
	import { headlineChars, hoursOrMinutes, plural } from "$lib/utils/format";
	import { proxied } from "$lib/utils/images";
	import { posterTone, type Tone } from "$lib/utils/posterTone";
	import type { TopItem } from "$lib/server/stats";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import Backdrop from "../ui/Backdrop.svelte";

	export let topItem: TopItem;
	export let type: "show" | "movie";
	export let rank: number = 1;
	export let share: number = 0;
	export let index = 1;

	let tone: Tone | null = null;
	let primaryFailed = false;
	let allFailed = false;
	let tiltX = 0;
	let tiltY = 0;

	$: label = type === "show" ? "series" : "film";
	$: cardId = `top-${type}-${rank}-card`;
	$: src = proxied(primaryFailed ? topItem.tmdbImageUrl : topItem.tmdbImageUrl || topItem.imageUrl);
	$: watched = hoursOrMinutes(topItem.minutes);
	type Fact = { value: number; label: string; suffix?: string };
	let facts: Fact[] = [];
	$: facts = [
		...(type === "show" && topItem.episodes ? [{ value: topItem.episodes, label: plural(topItem.episodes, "episode") }] : []),
		{ value: watched.value, label: watched.unit },
		...(type === "movie" && topItem.count > 1 ? [{ value: topItem.count, label: "plays" }] : []),
		...(share > 0 ? [{ value: share, label: "of your viewing", suffix: "%" }] : []),
	];

	function onLoad(event: Event) {
		tone = posterTone(event.currentTarget as HTMLImageElement);
	}

	function onError() {
		if (!primaryFailed && topItem.tmdbImageUrl && topItem.imageUrl) primaryFailed = true;
		else allFailed = true;
	}

	function onPointerMove(event: PointerEvent) {
		if (event.pointerType === "touch") return;
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		tiltY = ((event.clientX - rect.left) / rect.width - 0.5) * 14;
		tiltX = -((event.clientY - rect.top) / rect.height - 0.5) * 10;
	}
</script>

<div
	class="card-base scene hero {type}"
	id={cardId}
	style={tone ? `--bg:${tone.bg};--ink-rgb:${tone.inkRgb};--accent:${tone.accent}` : ""}
	on:pointermove={onPointerMove}
	on:pointerleave={() => (tiltX = tiltY = 0)}
	role="presentation"
>
	<div class="share-container">
		<ShareButton targetId={cardId} fileName="emby-wrapped-top-{type}.png" />
	</div>

	<div class="scene-kicker label">
		<span>{String(index).padStart(2, "0")} / Most-watched {label}</span>
		<span>No. {rank}</span>
	</div>

	<Backdrop src={topItem.backdropUrl} />

	<div class="card-content">
		<div class="stage">
			<span class="numeral font-headline fx-fade" style="--d:500ms" aria-hidden="true">{rank}</span>
			<div class="tilt" style="transform: rotateX({tiltX}deg) rotateY({tiltY}deg)">
				<div class="poster fx-pop" style="--d:250ms">
					{#if !allFailed && src}
						<img {src} alt={topItem.name} crossorigin="anonymous" on:load={onLoad} on:error={onError} />
					{:else}
						<div class="poster-fallback font-headline">{topItem.name.charAt(0)}</div>
					{/if}
					<span class="glint" aria-hidden="true"></span>
				</div>
			</div>
		</div>

		<h2 class="title font-headline fit-headline" style="--chars:{headlineChars(topItem.name)}; --fit-max:5.5rem">
			<span class="mask"><span style="--d:650ms">{topItem.name}</span></span>
		</h2>

		<div class="facts">
			{#each facts as fact, i}
				<div class="fact fx-up" style="--d:{900 + i * 120}ms">
					<strong class="font-headline">
						<AnimatedNumber value={fact.value} duration={1200} />{fact.suffix ?? ""}
					</strong>
					<span class="label">{fact.label}</span>
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	.hero {
		--bg: #14232b;
		--ink-rgb: var(--paper-rgb);
		--accent: var(--lime);
		transition: background-color 0.9s ease;
	}

	.hero.movie { --bg: #2b1216; --accent: var(--gold); }

	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 60; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	.stage {
		position: relative;
		display: flex;
		justify-content: center;
		perspective: 900px;
		margin-bottom: 0.4rem;
	}

	.numeral {
		position: absolute;
		right: -0.04em;
		bottom: 0;
		font-size: clamp(9rem, 48vw, 20rem);
		color: var(--accent);
		opacity: 0.9;
		line-height: 0.75;
		z-index: 0;
	}

	.tilt {
		position: relative;
		z-index: 1;
		transition: transform 0.4s var(--ease-out);
		transform-style: preserve-3d;
	}

	.poster {
		position: relative;
		height: clamp(190px, calc(100dvh - 490px), 430px);
		aspect-ratio: 2 / 3;
		overflow: hidden;
		border-radius: 6px;
		background: var(--line);
		box-shadow: 0 30px 60px -18px rgba(0, 0, 0, 0.65);
		animation-name: hero-poster;
	}

	@keyframes hero-poster {
		from { opacity: 0; transform: translateY(40px) rotate(-4deg) scale(0.92); }
	}

	.poster img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.poster-fallback {
		width: 100%;
		height: 100%;
		display: grid;
		place-items: center;
		font-size: 7rem;
		color: var(--accent);
	}

	/* One light sweep across the poster as it lands. Rests off-frame. */
	.glint {
		position: absolute;
		inset: 0;
		background: linear-gradient(105deg, transparent 35%, rgba(255, 255, 255, 0.42) 50%, transparent 65%);
		transform: translateX(-120%);
		animation: glint 1.3s var(--ease-out) 0.9s both;
		pointer-events: none;
	}

	@keyframes glint {
		from { transform: translateX(-120%); }
		to { transform: translateX(120%); }
	}

	.title { color: var(--ink); }

	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.75rem;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.fact { display: flex; flex-direction: column; gap: 0.3rem; }

	.fact strong {
		font-size: clamp(2.4rem, 11vw, 3.5rem);
		line-height: 0.85;
		color: var(--accent);
	}

	.fact strong :global(.animated-number) { font-family: inherit; }

	.fact .label { color: var(--muted); }

	@media (prefers-reduced-motion: reduce) {
		.glint { display: none; }
		.tilt { transition: none; }
	}
</style>
