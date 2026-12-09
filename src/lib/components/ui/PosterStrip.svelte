<script lang="ts">
	import { onMount, tick } from "svelte";

	/** Proxied poster URLs, each shown once per pass before repeating to fill wide screens. */
	export let posters: string[];
	/** Run left-to-right instead of right-to-left. */
	export let reverse = false;
	/** Entrance delay, ms. */
	export let delay = 0;
	/** Projector speed, px per second. */
	export let speed = 42;

	let band: HTMLDivElement;
	let film: HTMLDivElement;
	let frames: HTMLDivElement;
	let ready = false;
	let vars = "";
	let reps = 1;

	// Use up to 30 distinct posters per strip; repeat the sequence if needed to overfill wide desktop/4K screens.
	$: base = posters.slice(0, 30);
	$: passItems = Array.from({ length: reps }, () => base).flat();
	$: rendered = [...passItems, ...passItems];

	async function measureAndConfigure() {
		if (!band || !film || !frames || base.length === 0) return;

		const width = band.clientWidth;
		if (width <= 0) return;

		// Measure one base pass from the actual rendered tile geometry.
		const children = frames.children;
		const baseLen = base.length;
		let singlePassWidth = 0;
		if (children.length > baseLen) {
			const first = children[0] as HTMLElement;
			const nextStart = children[baseLen] as HTMLElement;
			singlePassWidth = nextStart.offsetLeft - first.offsetLeft;
		}
		if (singlePassWidth <= 0) {
			const first = children[0] as HTMLElement | undefined;
			const tileW = first?.offsetWidth || 88;
			singlePassWidth = baseLen * (tileW + 8);
		}

		// Always ensure a single pass is wider than the full rotated tape (+ margin) so the reel spans edge-to-edge and loops seamlessly.
		const neededReps = Math.min(8, Math.max(1, Math.ceil((width + 240) / Math.max(1, singlePassWidth))));
		if (neededReps !== reps) {
			reps = neededReps;
			await tick();
		}

		// Measure exact pixel distance between pass 1 start and pass 2 start (includes trailing flex gap).
		const passCount = passItems.length;
		const updatedChildren = frames.children;
		let step = singlePassWidth * reps;
		if (updatedChildren.length > passCount) {
			const first = updatedChildren[0] as HTMLElement;
			const secondPass = updatedChildren[passCount] as HTMLElement;
			const measured = secondPass.offsetLeft - first.offsetLeft;
			if (measured > 0) step = measured;
		}

		const dir = reverse ? -1 : 1;
		const a = reverse ? -step : 0;
		const b = reverse ? 0 : -step;
		const secs = Math.max(12, step / speed);
		const from = a + dir * Math.min(width * 1.15, step * 0.9);
		vars = `--a:${a}px; --b:${b}px; --from:${from}px; --secs:${secs}s; --d:${delay}ms`;
		ready = true;
	}

	onMount(() => {
		let cancelled = false;
		let ro: ResizeObserver | null = null;
		let resizeTimer: ReturnType<typeof setTimeout> | null = null;

		(async () => {
			if (!film) return;
			const imgs = [...film.querySelectorAll<HTMLImageElement>("img")];
			await Promise.race([
				Promise.all(imgs.slice(0, 12).map((img) => img.decode().catch(() => {}))),
				new Promise((r) => setTimeout(r, 600))
			]);
			if (cancelled) return;
			await measureAndConfigure();

			if (typeof ResizeObserver !== "undefined" && band) {
				let lastWidth = band.clientWidth;
				let lastHeight = band.clientHeight;
				ro = new ResizeObserver(() => {
					if (
						!band ||
						(Math.abs(band.clientWidth - lastWidth) < 24 && Math.abs(band.clientHeight - lastHeight) < 8)
					) {
						return;
					}
					lastWidth = band.clientWidth;
					lastHeight = band.clientHeight;
					if (resizeTimer) clearTimeout(resizeTimer);
					resizeTimer = setTimeout(() => {
						if (!cancelled) measureAndConfigure();
					}, 120);
				});
				ro.observe(band);
			}
		})();

		return () => {
			cancelled = true;
			ro?.disconnect();
			if (resizeTimer) clearTimeout(resizeTimer);
		};
	});

	function hide(e: Event) {
		(e.currentTarget as HTMLElement).style.display = "none";
	}
</script>

<!-- A length of film: zips in fast on GPU translate3d, then runs through like a projector. -->
{#if base.length}
	<div class="band loop" class:ready bind:this={band} style={vars} aria-hidden="true">
		<div class="film" bind:this={film}>
			<div class="frames" bind:this={frames}>
				{#each rendered as src}<img {src} alt="" decoding="async" on:error={hide} />{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.band {
		display: flex;
		justify-content: flex-start;
		width: 100%;
		pointer-events: none;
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
		box-shadow: 0 18px 28px -16px rgba(0, 0, 0, 0.65);
		transform: translate3d(var(--a, 0px), 0, 0);
		will-change: transform;
	}

	.band:not(.ready) .film { visibility: hidden; }

	/* Projector: zip in on entrance, then constant speed, one direction, forever. */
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
		width: calc(var(--strip-h, 130px) * 2 / 3);
		flex-shrink: 0;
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
