<script lang="ts">
	import { onMount, tick } from "svelte";
	/** Proxied poster URLs. */
	export let posters: string[];
	export let cols = 4;

	// Wide screens get extra columns so posters stay poster-sized without exploding DOM count.
	let n = cols;

	let wall: HTMLDivElement;
	let ready = false;

	onMount(async () => {
		if (!wall) return;
		if (innerWidth > 900) {
			n = Math.min(6, cols * 2);
			await tick();
		}
		// Only wait on the visible first-screen posters (800ms cap) so the wall renders fast.
		const imgs = [...wall.querySelectorAll("img")].slice(0, Math.min(n * 3, 18));
		await Promise.race([
			Promise.all(imgs.map((img) => img.decode().catch(() => {}))),
			new Promise((r) => setTimeout(r, 800))
		]);
		ready = true;
	});

	// Deal up to 5 unique posters per column and double (2x) for a seamless -50% GPU loop.
	$: columns = Array.from({ length: n }, (_, c) => {
		const own = posters.filter((_, i) => i % n === c);
		const base = (own.length ? own : posters).slice(0, 5);
		// Ensure at least 4 tiles per pass so tall viewports never see a gap
		const pass: string[] = [];
		while (pass.length < 4 && base.length > 0) {
			for (const src of base) {
				pass.push(src);
				if (pass.length >= Math.max(4, base.length)) break;
			}
		}
		return [...pass, ...pass];
	});
</script>

{#if posters.length}
	<div class="wall" class:ready bind:this={wall} style="--cols:{n}" aria-hidden="true">
		{#each columns as col, c}
			<div class="col" class:down={c % 2 === 1} style="--dur:{42 + c * 8}s">
				{#each col as src}
					<img {src} alt="" decoding="async" />
				{/each}
			</div>
		{/each}
	</div>
{/if}

<style>
	.wall {
		position: absolute;
		inset: -18% -18%;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		gap: 12px;
		transform: rotate(-11deg);
		z-index: 0;
		pointer-events: none;
		contain: layout style paint;
	}

	.wall:not(.ready) { visibility: hidden; }
	.wall.ready { animation: wall-in 1.4s var(--ease-out) both; }

	@keyframes wall-in {
		from { opacity: 0; transform: rotate(-18deg) scale(1.25); }
	}

	.col {
		display: flex;
		flex-direction: column;
		gap: 12px;
		will-change: transform;
		animation: col-up var(--dur) linear infinite;
	}

	.col.down {
		margin-top: -90px;
		animation-direction: reverse;
	}

	@keyframes col-up {
		from { transform: translate3d(0, 0, 0); }
		to { transform: translate3d(0, -50%, 0); }
	}

	img {
		width: 100%;
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 6px;
		display: block;
		border: 1px solid rgba(0, 0, 0, 0.35);
	}

	@media (prefers-reduced-motion: reduce) {
		.wall, .col { animation: none; }
	}
</style>
