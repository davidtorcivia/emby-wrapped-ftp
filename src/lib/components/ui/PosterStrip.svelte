<script lang="ts">
	import { onMount, tick } from "svelte";

	/** Proxied poster URLs, each shown once per pass. */
	export let posters: string[];
	/** Run left-to-right instead of right-to-left. */
	export let reverse = false;
	/** Entrance delay, ms. */
	export let delay = 0;
	/** Projector speed, px per second. */
	export let speed = 42;

	let band: HTMLDivElement;
	let film: HTMLDivElement;
	let ready = false;
	let loop = false;
	let vars = "";

	// Hold the strip until every frame has decoded, so it never zips in with holes. Then, if one
	// pass is longer than the band, run it as an endless reel: a second pass follows the first,
	// and one pass always overfills the band, so no poster is ever on screen twice. Otherwise
	// drift back and forth across what there is.
	onMount(async () => {
		if (!film) return;
		const imgs = [...film.querySelectorAll<HTMLImageElement>(".frames:not(.smear) img")];
		// ponytail: 4s cap so a slow poster can't hold the strip back forever.
		await Promise.race([Promise.all(imgs.map((img) => img.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]);
		const pass = film.scrollWidth;
		const width = band.clientWidth;
		const dir = reverse ? -1 : 1;
		let a: number, b: number, secs: number;
		if (pass > width + 40) {
			loop = true;
			await tick();
			// Doubling adds exactly one period (frames plus their gaps).
			const step = film.scrollWidth - pass || pass;
			a = reverse ? -step : 0;
			b = reverse ? 0 : -step;
			secs = step / speed;
		} else {
			const travel = Math.max(0, pass - width);
			a = (dir * travel) / 2;
			b = (-dir * travel) / 2;
			secs = Math.max(16, travel / 22);
		}
		const from = a + dir * (width + pass);
		vars = `--a:${a}px; --b:${b}px; --from:${from}px; --secs:${secs}s; --d:${delay}ms`;
		ready = true;
	});

	function hide(e: Event) {
		(e.currentTarget as HTMLElement).style.display = "none";
	}
</script>

<!-- A length of film: it zips in motion-blurred, then runs through like a projector. -->
{#if posters.length}
	<div class="band" class:ready class:loop bind:this={band} style={vars} aria-hidden="true">
		<div class="film" bind:this={film}>
			<div class="frames">
				{#each loop ? [...posters, ...posters] : posters as src}<img {src} alt="" on:error={hide} />{/each}
			</div>
			<div class="frames smear">
				{#each loop ? [...posters, ...posters] : posters as src}<img {src} alt="" on:error={hide} />{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.band {
		display: flex;
		justify-content: center;
		pointer-events: none;
	}

	.band.loop { justify-content: flex-start; }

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
		transform: translateX(var(--a, 0));
	}

	.band:not(.ready) .film { visibility: hidden; }

	.ready .film {
		animation:
			zip 1.4s cubic-bezier(0.12, 0.8, 0.2, 1) var(--d) both,
			drift var(--secs) ease-in-out calc(var(--d) + 1.4s) infinite alternate;
	}

	/* Projector: constant speed, one direction, forever. */
	.ready.loop .film {
		animation:
			zip 1.4s cubic-bezier(0.12, 0.8, 0.2, 1) var(--d) both,
			drift var(--secs) linear calc(var(--d) + 1.4s) infinite;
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
	.frames.smear {
		position: absolute;
		top: 17px;
		left: 10px;
		filter: url(#film-motion-blur);
		opacity: 0;
	}

	.ready .frames.smear { animation: smear 1.4s linear var(--d) both; }
	.ready .frames:not(.smear) {
		animation:
			sharpen 1.4s linear var(--d) both,
			flicker 0.5s steps(4) calc(var(--d) + 1.4s) infinite;
	}

	@keyframes smear {
		0%, 45% { opacity: 1; }
		100% { opacity: 0; }
	}

	@keyframes sharpen {
		0%, 35% { opacity: 0.15; }
		100% { opacity: 1; }
	}

	/* A faint projector flicker. */
	@keyframes flicker {
		0% { opacity: 1; }
		25% { opacity: 0.93; }
		50% { opacity: 1; }
		75% { opacity: 0.96; }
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
