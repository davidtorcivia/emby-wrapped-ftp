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

	// Cap per-strip tiles so the reel stays silky smooth on GPU memory while still overfilling any screen.
	$: items = posters.slice(0, 16);

	onMount(async () => {
		if (!film) return;
		const imgs = [...film.querySelectorAll<HTMLImageElement>("img")];
		await Promise.race([
			Promise.all(imgs.slice(0, 10).map((img) => img.decode().catch(() => {}))),
			new Promise((r) => setTimeout(r, 800))
		]);
		const pass = film.scrollWidth;
		const width = band.clientWidth;
		const dir = reverse ? -1 : 1;
		let a: number, b: number, secs: number;
		if (pass > width + 40) {
			loop = true;
			await tick();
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
		const from = a + dir * (width + Math.min(pass, width * 1.4));
		vars = `--a:${a}px; --b:${b}px; --from:${from}px; --secs:${secs}s; --d:${delay}ms`;
		ready = true;
	});

	function hide(e: Event) {
		(e.currentTarget as HTMLElement).style.display = "none";
	}
</script>

<!-- A length of film: zips in fast on GPU translate3d, then runs through like a projector. -->
{#if items.length}
	<div class="band" class:ready class:loop bind:this={band} style={vars} aria-hidden="true">
		<div class="film" bind:this={film}>
			<div class="frames">
				{#each loop ? [...items, ...items] : items as src}<img {src} alt="" decoding="async" on:error={hide} />{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.band {
		display: flex;
		justify-content: center;
		pointer-events: none;
		contain: layout style;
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
		box-shadow: 0 18px 28px -16px rgba(0, 0, 0, 0.65);
		transform: translate3d(var(--a, 0), 0, 0);
		will-change: transform;
		contain: layout style paint;
	}

	.band:not(.ready) .film { visibility: hidden; }

	.ready .film {
		animation:
			zip 1.25s cubic-bezier(0.12, 0.8, 0.2, 1) var(--d) both,
			drift var(--secs) ease-in-out calc(var(--d) + 1.25s) infinite alternate;
	}

	/* Projector: constant speed, one direction, forever. */
	.ready.loop .film {
		animation:
			zip 1.25s cubic-bezier(0.12, 0.8, 0.2, 1) var(--d) both,
			drift var(--secs) linear calc(var(--d) + 1.25s) infinite;
	}

	@keyframes zip {
		from { transform: translate3d(var(--from), 0, 0) scaleX(1.08); }
		to { transform: translate3d(var(--a), 0, 0) scaleX(1); }
	}

	@keyframes drift {
		from { transform: translate3d(var(--a), 0, 0); }
		to { transform: translate3d(var(--b), 0, 0); }
	}

	.frames {
		display: flex;
		gap: 8px;
	}

	img {
		height: var(--strip-h, 130px);
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 2px;
		display: block;
	}

	:global(.snapshot-mode) .band { justify-content: center; }
	:global(.snapshot-mode) .film { transform: none !important; visibility: visible !important; }

	@media (prefers-reduced-motion: reduce) {
		.ready .film { animation: none !important; }
	}
</style>
