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
	.progress-rail {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 7px 9px;
		background: rgba(4, 6, 14, 0.58);
		backdrop-filter: blur(16px) saturate(1.2);
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.24);
	}

	.segment {
		width: 13px;
		height: 10px;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
		display: flex;
		align-items: center;
		transition: width 0.35s var(--ease-cinema);
	}

	.segment span {
		width: 100%;
		height: 3px;
		border-radius: 99px;
		background: rgba(255, 255, 255, 0.18);
		transition: all 0.35s var(--ease-cinema);
	}

	.segment.past span {
		background: linear-gradient(90deg, rgba(0,229,255,0.7), rgba(168,85,247,0.55));
	}

	.segment.active {
		width: 26px;
	}

	.segment.active span {
		background: linear-gradient(90deg, var(--accent-primary), var(--accent-violet), var(--accent-rose));
		box-shadow: 0 0 12px rgba(0, 229, 255, 0.45);
	}

	.segment:hover span {
		background: rgba(255, 255, 255, 0.42);
	}

	.segment.active:hover span,
	.segment.past:hover span {
		background: linear-gradient(90deg, var(--accent-primary), var(--accent-violet), var(--accent-rose));
	}
</style>
