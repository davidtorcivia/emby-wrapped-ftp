<script lang="ts">
	import { createEventDispatcher } from "svelte";

	export let total: number;
	export let current: number;

	const dispatch = createEventDispatcher<{ select: { index: number } }>();
</script>

<div class="progress-rail" aria-label="Story progress">
	{#each Array(total) as _, i}
		<button
			class="segment"
			class:active={i === current}
			class:past={i < current}
			on:click|stopPropagation={() => dispatch("select", { index: i })}
			aria-label="Go to card {i + 1}"
			aria-current={i === current ? "step" : undefined}
		>
			<span></span>
		</button>
	{/each}
</div>

<style>
	/* Story-style rail drawn in the current scene's ink. */
	.progress-rail {
		display: flex;
		min-width: 0;
		flex: 1 1 auto;
		align-items: center;
		gap: 5px;
		padding: 8px 4px;
		color: var(--chrome-ink, #fff);
		transition: color 0.5s ease;
	}

	.segment {
		flex: 0 1 14px;
		min-width: 6px;
		width: 14px;
		height: 14px;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
		display: flex;
		align-items: center;
		transition: width 0.45s var(--ease-out);
	}

	.segment span {
		width: 100%;
		height: 3px;
		border-radius: 99px;
		background: currentColor;
		opacity: 0.25;
		transition: opacity 0.35s ease;
	}

	.segment.past span { opacity: 0.7; }
	.segment.active { width: 34px; flex: 0 0 30px; }
	.segment.active span { opacity: 1; }
	.segment:hover span { opacity: 0.85; }
</style>
