<script lang="ts">
	import { proxied } from "$lib/utils/images";

	/** Raw artwork URL (proxied here). Nothing renders without one, or if it fails to load. */
	export let src: string | undefined;
	/** How far down the scene the art reaches. */
	export let height = "62%";

	let failed = false;
</script>

{#if src && !failed}
	<div class="backdrop" style="height:calc({height} + 18%)" aria-hidden="true">
		<img src={proxied(src)} alt="" decoding="async" on:error={() => (failed = true)} />
		<!-- Art shows from its top edge; a light shade keeps the rail visible. The lower part stays
		     partly see-through and feathers out under the content. -->
		<div class="fade"></div>
	</div>
{/if}

<style>
	.backdrop {
		position: absolute;
		inset: 0 0 auto 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		-webkit-mask-image: linear-gradient(#000 0 52%, rgba(0, 0, 0, 0.42) 74%, rgba(0, 0, 0, 0.22) 88%, transparent 100%);
		mask-image: linear-gradient(#000 0 52%, rgba(0, 0, 0, 0.42) 74%, rgba(0, 0, 0, 0.22) 88%, transparent 100%);
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center top;
		display: block;
		transform-origin: center top;
		will-change: transform;
		animation:
			bd-in 1.6s var(--ease-out) both,
			bd-drift 24s ease-in-out 1.6s infinite alternate;
	}

	.fade {
		position: absolute;
		inset: 0;
		background: linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0) 5.5rem);
	}

	/* html2canvas ignores masks: exports paint the feather instead. */
	:global(.snapshot-mode) .fade {
		background:
			linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0) 5.5rem),
			linear-gradient(transparent 50%, var(--bg) 100%);
	}

	@keyframes bd-in {
		from { opacity: 0; transform: scale(1.22); }
		to { opacity: 1; transform: scale(1.06); }
	}

	@keyframes bd-drift {
		from { transform: translate3d(0, 0, 0) scale(1.06); }
		to { transform: translate3d(-2.5%, 1.5%, 0) scale(1.14); }
	}

	@media (prefers-reduced-motion: reduce) {
		img { animation: none; }
	}
</style>
