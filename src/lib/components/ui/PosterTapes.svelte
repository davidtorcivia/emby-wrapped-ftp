<script lang="ts">
	import PosterStrip from "./PosterStrip.svelte";

	/** Proxied poster URLs; split across two bands taped across the top of the scene. */
	export let posters: string[];

	$: half = Math.ceil(posters.length / 2);
	$: first = posters.length > 5 ? posters.slice(0, half) : posters;
	$: second = posters.length > 5 ? posters.slice(half) : [...posters].reverse();
</script>

{#if posters.length}
	<div class="tapes" aria-hidden="true">
		<div class="tape one"><PosterStrip posters={first} duration={55} /></div>
		<div class="tape two"><PosterStrip posters={second} reverse duration={65} /></div>
	</div>
{/if}

<style>
	.tapes { position: absolute; inset: 0; z-index: 1; pointer-events: none; }

	.tape {
		position: absolute;
		left: -20%;
		width: 140%;
		padding: 10px 0;
		background: var(--carbon);
		--strip-h: clamp(96px, 15vh, 150px);
		box-shadow: 0 20px 40px -18px rgba(0, 0, 0, 0.6);
		animation: tape-in 1.2s var(--ease-out) both;
	}

	.tape.one { top: 13%; transform: rotate(-7deg); animation-delay: 0.15s; }
	.tape.two { top: 31%; transform: rotate(4deg); animation-delay: 0.3s; }

	@keyframes tape-in {
		from { opacity: 0; transform: translateX(-40%) rotate(-14deg); }
	}

	@media (max-height: 760px) {
		.tape.two { display: none; }
	}

	@media (prefers-reduced-motion: reduce) {
		.tape { animation: none; }
	}
</style>
