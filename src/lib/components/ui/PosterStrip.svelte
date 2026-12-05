<script lang="ts">
	import { onMount } from "svelte";

	/** Proxied poster URLs, each shown once. */
	export let posters: string[];
	/** Zip in from the left instead of the right. */
	export let reverse = false;
	/** Entrance delay, ms. */
	export let delay = 0;

	let band: HTMLDivElement;
	let film: HTMLDivElement;
	let ready = false;
	let travel = 0;

	// Hold the strip until every frame has decoded, so it never zips in with holes.
	onMount(async () => {
		if (!film) return;
		const imgs = [...film.querySelectorAll<HTMLImageElement>(".frames:not(.blur) img")];
		// ponytail: 4s cap so a slow poster can't hold the strip back forever.
		await Promise.race([Promise.all(imgs.map((img) => img.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]);
		travel = Math.max(0, film.scrollWidth - band.clientWidth);
		ready = true;
	});

	function hide(e: Event) {
		(e.currentTarget as HTMLElement).style.display = "none";
	}
</script>

<!-- A length of film: it zips in motion-blurred, settles, then drifts across its own frames.
     No loop, so no poster ever appears twice. -->
{#if posters.length}
	<div
		class="band"
		class:ready
		class:reverse
		bind:this={band}
		style="--travel:{travel}px; --d:{delay}ms; --drift:{Math.max(16, travel / 22)}s"
		aria-hidden="true"
	>
		<div class="film" bind:this={film}>
			<div class="frames">
				{#each posters as src}<img {src} alt="" on:error={hide} />{/each}
			</div>
			<div class="frames blur">
				{#each posters as src}<img {src} alt="" on:error={hide} />{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.band {
		--a: calc(var(--travel) / 2);
		--b: calc(var(--travel) / -2);
		--from: calc(var(--a) + 130vw);
		display: flex;
		justify-content: center;
		pointer-events: none;
	}

	.band.reverse {
		--a: calc(var(--travel) / -2);
		--b: calc(var(--travel) / 2);
		--from: calc(var(--a) - 130vw);
	}

	/* Sprocket holes run along both edges and travel with the frames. */
	.film {
		position: relative;
		flex-shrink: 0;
		padding: 17px 10px;
		background-color: #0c0b0f;
		background-image:
			linear-gradient(90deg, #efe6d2 0 9px, transparent 9px),
			linear-gradient(90deg, #efe6d2 0 9px, transparent 9px);
		background-size: 19px 7px;
		background-repeat: repeat-x;
		background-position: 5px 5px, 5px calc(100% - 5px);
		box-shadow: 0 22px 40px -18px rgba(0, 0, 0, 0.7);
		transform: translateX(var(--a));
	}

	.band:not(.ready) .film { visibility: hidden; }

	.ready .film {
		animation:
			zip 1.4s cubic-bezier(0.12, 0.8, 0.2, 1) var(--d) both,
			drift var(--drift) ease-in-out calc(var(--d) + 1.4s) infinite alternate;
	}

	@keyframes zip {
		from { transform: translateX(var(--from)); }
		to { transform: translateX(var(--a)); }
	}

	@keyframes drift {
		from { transform: translateX(var(--a)); }
		to { transform: translateX(var(--b)); }
	}

	.frames {
		display: flex;
		gap: 8px;
	}

	/* Motion blur: a horizontally smeared copy sits over the frames while they're fast, then fades. */
	.frames.blur {
		position: absolute;
		top: 17px;
		left: 10px;
		filter: url(#film-motion-blur);
		opacity: 0;
	}

	.ready .frames.blur { animation: smear 1.4s linear var(--d) both; }
	.ready .frames:not(.blur) { animation: sharpen 1.4s linear var(--d) both; }

	@keyframes smear {
		0%, 45% { opacity: 1; }
		100% { opacity: 0; }
	}

	@keyframes sharpen {
		0%, 35% { opacity: 0.15; }
		100% { opacity: 1; }
	}

	img {
		height: var(--strip-h, 130px);
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 2px;
		display: block;
	}

	@media (prefers-reduced-motion: reduce) {
		.ready .film, .ready .frames { animation: none !important; }
	}
</style>
