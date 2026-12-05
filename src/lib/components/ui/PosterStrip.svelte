<script lang="ts">
	/** Proxied poster URLs. */
	export let posters: string[];
	export let reverse = false;
	/** Seconds for one full loop. */
	export let duration = 50;

	// Enough frames to overfill a wide screen, then doubled for a seamless loop.
	$: reel = posters.length ? Array.from({ length: Math.max(14, posters.length) }, (_, i) => posters[i % posters.length]) : [];
</script>

{#if posters.length}
	<div class="band" aria-hidden="true">
		<div class="strip" class:reverse style="--dur:{duration}s">
			{#each [...reel, ...reel] as src}
				<img {src} alt="" />
			{/each}
		</div>
	</div>
{/if}

<style>
	.band {
		overflow: hidden;
		pointer-events: none;
	}

	.strip {
		display: flex;
		gap: 10px;
		width: max-content;
		animation: fx-marquee var(--dur) linear infinite;
	}

	.strip.reverse { animation-direction: reverse; }

	img {
		height: var(--strip-h, 130px);
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 5px;
		display: block;
	}

	@media (prefers-reduced-motion: reduce) {
		.strip { animation: none; }
	}
</style>
