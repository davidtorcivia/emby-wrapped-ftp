<script lang="ts">
	import { onMount, tick } from "svelte";
	/** Proxied poster URLs. */
	export let posters: string[];
	export let cols = 4;

	// Wide screens get twice the columns, so posters stay poster-sized.
	let n = cols;

	let wall: HTMLDivElement;
	let ready = false;

	// Hold the wall until the posters have decoded (4s cap), so it never fills in piecemeal.
	onMount(async () => {
		if (!wall) return;
		if (innerWidth > 900) {
			n = cols * 2;
			await tick();
		}
		const imgs = [...wall.querySelectorAll("img")].slice(0, posters.length);
		await Promise.race([Promise.all(imgs.map((img) => img.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]);
		ready = true;
	});

	// Deal posters round-robin into columns, tripled so the vertical loop never shows a gap.
	$: columns = Array.from({ length: n }, (_, c) => {
		const own = posters.filter((_, i) => i % n === c);
		const list = own.length ? own : posters;
		return [...list, ...list, ...list];
	});
</script>

{#if posters.length}
	<div class="wall" class:ready bind:this={wall} style="--cols:{n}" aria-hidden="true">
		{#each columns as col, c}
			<div class="col" class:down={c % 2 === 1} style="--dur:{46 + c * 9}s">
				{#each col as src}
					<img {src} alt="" />
				{/each}
			</div>
		{/each}
	</div>
{/if}

<style>
	.wall {
		position: absolute;
		inset: -30% -35%;
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		gap: 14px;
		transform: rotate(-11deg);
		z-index: 0;
		pointer-events: none;
	}

	.wall:not(.ready) { visibility: hidden; }
	.wall.ready { animation: wall-in 1.8s var(--ease-out) both; }

	@keyframes wall-in {
		from { opacity: 0; transform: rotate(-24deg) scale(1.6); }
	}

	.col {
		display: flex;
		flex-direction: column;
		gap: 14px;
		animation: col-up var(--dur) linear infinite;
	}

	.col.down { animation-direction: reverse; }

	@keyframes col-up {
		to { transform: translateY(-33.333%); }
	}

	img {
		width: 100%;
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 8px;
		display: block;
		box-shadow: 0 16px 30px -12px rgba(0, 0, 0, 0.6);
	}

	@media (prefers-reduced-motion: reduce) {
		.wall, .col { animation: none; }
	}
</style>
