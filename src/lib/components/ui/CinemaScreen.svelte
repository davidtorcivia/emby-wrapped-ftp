<script lang="ts">
	import { onMount } from "svelte";
	import { proxied } from "$lib/utils/images";
	import { observeActive } from "$lib/utils/whenActive";

	/** Raw backdrop URLs (proxied here), shown in turn on the screen. */
	export let images: string[];
	/** Seconds each slide holds. */
	export let hold = 4;

	let hall: HTMLDivElement;
	let screen: HTMLDivElement;
	let ready = false;
	let current = 0;

	$: slides = images.slice(0, 8);

	// The curtains wait until the first picture has decoded (900ms cap); slide timer only runs while active.
	onMount(() => {
		let destroyed = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		let active = false;

		const syncTimer = () => {
			clearInterval(timer);
			timer = undefined;
			if (!destroyed && ready && active && slides.length >= 2) {
				timer = setInterval(() => (current = (current + 1) % slides.length), hold * 1000);
			}
		};

		const stopObserve = observeActive(hall, (isActive) => {
			active = isActive;
			syncTimer();
		});

		const first = screen?.querySelector("img");
		Promise.race([first?.decode().catch(() => {}), new Promise((r) => setTimeout(r, 900))]).then(() => {
			if (destroyed) return;
			ready = true;
			syncTimer();
		});

		return () => {
			destroyed = true;
			clearInterval(timer);
			stopObserve();
		};
	});

	function hide(e: Event) {
		(e.currentTarget as HTMLElement).style.display = "none";
	}
</script>

<!-- An auditorium: curtains part, the screen flickers on and runs through the year's titles,
     with a projector beam overhead and a row of seats in front. -->
<div class="hall" class:ready bind:this={hall} aria-hidden="true">
	<div class="beam"></div>
	<div class="screen" bind:this={screen} style="--hold:{hold}s">
		{#each slides as src, i}
			<img class="slide" class:on={i === current} class:solo={slides.length === 1} src={proxied(src)} alt="" decoding="async" on:error={hide} />
		{/each}
		<div class="glare"></div>
		<div class="curtain left"></div>
		<div class="curtain right"></div>
	</div>
	<div class="seats"></div>
</div>

<style>
	.hall {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		align-self: stretch;
		margin: -0.25rem -1.5rem 1.25rem;
		display: grid;
		place-items: center;
		container-type: size;
		pointer-events: none;
		z-index: 1;
	}

	@media (min-width: 768px) {
		.hall { margin: 0 -7rem 1.5rem; }
	}

	.screen {
		position: relative;
		width: min(92cqw, 150cqh, 46rem);
		aspect-ratio: 1.85;
		margin-bottom: 14cqh;
		overflow: hidden;
		border-radius: 4px;
		background: #050406;
		box-shadow:
			0 0 0 6px var(--carbon),
			0 0 60px 10px rgb(255 240 210 / 0.35),
			0 30px 50px -20px rgba(0, 0, 0, 0.7);
		transform: perspective(900px) rotateX(4deg);
	}

	/* Slides take turns: the current one fades up and keeps pushing in while it holds. */
	.slide {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 25%;
		opacity: 0;
		transform: scale(1.02);
		transition: opacity 1.2s ease, transform calc(var(--hold) + 1.2s) linear;
	}

	.slide.on { opacity: 1; transform: scale(1.12); will-change: transform, opacity; }

	.ready .slide.solo { animation: push 14s ease-in-out infinite alternate; }

	@keyframes push { from { transform: scale(1.02); } to { transform: scale(1.14); } }

	/* Projector flicker across the picture. */
	.glare {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 50% 0%, rgb(255 255 255 / 0.18), transparent 60%);
		animation: flicker 0.4s steps(3) infinite;
	}

	@keyframes flicker {
		0% { opacity: 1; }
		33% { opacity: 0.6; }
		66% { opacity: 0.85; }
	}

	/* Red velvet, folded; they part once the first picture is ready. */
	.curtain {
		position: absolute;
		top: -2%;
		bottom: -2%;
		width: 52%;
		z-index: 2;
		background:
			linear-gradient(to bottom, rgba(0, 0, 0, 0.35), transparent 30%, transparent 75%, rgba(0, 0, 0, 0.45)),
			repeating-linear-gradient(90deg, #7a0e12 0 6%, #b3181d 9%, #d8242a 12%, #9b1318 16%, #7a0e12 20%);
		transform: translateX(-102%);
	}

	.curtain.right { right: 0; transform: translateX(102%); }

	.hall:not(.ready) .curtain.left { transform: translateX(0); }
	.hall:not(.ready) .curtain.right { transform: translateX(0); }

	.ready .curtain.left { animation: part-l 1.6s cubic-bezier(0.65, 0, 0.25, 1) 0.2s both; }
	.ready .curtain.right { animation: part-r 1.6s cubic-bezier(0.65, 0, 0.25, 1) 0.2s both; }

	@keyframes part-l { from { transform: translateX(0); } }
	@keyframes part-r { from { transform: translateX(0); } }

	/* The beam: a soft cone from the back of the room up to the screen. */
	.beam {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 120cqw;
		height: 90cqh;
		translate: -50% 0;
		background: linear-gradient(to top, rgb(255 244 220 / 0.32), rgb(255 244 220 / 0.04) 80%, transparent);
		clip-path: polygon(46% 100%, 54% 100%, 88% 0, 12% 0);
		animation: beam 3.2s ease-in-out infinite alternate;
	}

	@keyframes beam {
		from { opacity: 0.55; }
		to { opacity: 1; }
	}

	/* Two rows of seat backs in silhouette. */
	.seats {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -2px;
		height: 18cqh;
		background:
			radial-gradient(ellipse 46% 70% at 50% 100%, var(--carbon) 0 98%, transparent 100%) 0 100% / 13cqh 70% repeat-x,
			radial-gradient(ellipse 46% 70% at 50% 100%, rgb(12 11 15 / 0.75) 0 98%, transparent 100%) 6.5cqh 0 / 13cqh 75% repeat-x;
	}

	/* html2canvas can't clip the cone or skew the screen. */
	:global(.snapshot-mode) .beam, :global(.snapshot-mode) .seats, :global(.snapshot-mode) .curtain, :global(.snapshot-mode) .slide:not(.on) { display: none; }
	:global(.snapshot-mode) .screen { transform: none; }
	:global(.snapshot-mode) .slide.on { transform: none; opacity: 1; }

	@media (prefers-reduced-motion: reduce) {
		.slide, .glare, .beam, .curtain { animation: none !important; transition: none !important; }
	}
</style>
