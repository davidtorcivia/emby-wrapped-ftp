<script lang="ts">
	/** Proxied poster URLs. */
	export let posters: string[];
	export let cols = 4;

	// Deal posters round-robin into columns, tripled so the vertical loop never shows a gap.
	$: columns = Array.from({ length: cols }, (_, c) => {
		const own = posters.filter((_, i) => i % cols === c);
		const list = own.length ? own : posters;
		return [...list, ...list, ...list];
	});
</script>

{#if posters.length}
	<div class="wall" style="--cols:{cols}" aria-hidden="true">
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
		animation: wall-in 1.8s var(--ease-out) both;
	}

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
