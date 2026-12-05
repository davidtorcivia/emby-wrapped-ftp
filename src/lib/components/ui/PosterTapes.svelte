<script lang="ts">
	import PosterStrip from "./PosterStrip.svelte";

	/** Proxied poster URLs. Split between two lengths of film; never repeated. */
	export let posters: string[];

	$: unique = [...new Set(posters)];
	$: two = unique.length >= 10;
	$: half = Math.ceil(unique.length / 2);
</script>

<!-- Takes whatever height the scene's content leaves, so the film never runs over the numbers. -->
{#if unique.length}
	<div class="tapes" class:two aria-hidden="true">
		<div class="tape one"><PosterStrip posters={two ? unique.slice(0, half) : unique} delay={150} /></div>
		{#if two}
			<div class="tape two"><PosterStrip posters={unique.slice(half)} reverse delay={350} /></div>
		{/if}
	</div>
{/if}

<style>
	.tapes {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		align-self: stretch;
		margin: -0.5rem -1.5rem 1.25rem;
		container-type: size;
		z-index: 1;
		pointer-events: none;
	}

	@media (min-width: 768px) {
		.tapes { margin: 0 -7rem 1.5rem; }
	}

	.tape {
		position: absolute;
		left: -15%;
		width: 130%;
		--strip-h: clamp(64px, 62cqh, 170px);
		top: 50%;
		transform: translateY(-50%) rotate(-5deg);
	}

	.two .tape { --strip-h: clamp(56px, 30cqh, 150px); }
	.two .one { top: 4%; transform: rotate(-6deg); }
	.two .two { top: auto; bottom: 4%; transform: rotate(4deg); }

	/* Too short for two lengths: keep the first, centred. */
	@container (max-height: 230px) {
		.two .two { display: none; }
		.two .one { --strip-h: clamp(56px, 62cqh, 150px); top: 50%; transform: translateY(-50%) rotate(-5deg); }
	}
</style>
