<script lang="ts">
	import { proxied } from "$lib/utils/images";

	/** Raw artwork URL (proxied here). Nothing renders without one, or if it fails to load. */
	export let src: string | undefined;
	/** How far down the scene the art reaches. */
	export let height = "62%";
	/** Fade the foot of the art into the scene; off, the art ends on a hard edge. */
	export let foot = true;

	let failed = false;
</script>

{#if src && !failed}
	<div class="backdrop" style="height:{height}" aria-hidden="true">
		<img src={proxied(src)} alt="" on:error={() => (failed = true)} />
		<!-- Art shows from its top edge; a light shade keeps the rail visible, the foot fades into the scene. -->
		<div class="fade" class:foot></div>
	</div>
{/if}

<style>
	.backdrop {
		position: absolute;
		inset: 0 0 auto 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center top;
		display: block;
		transform-origin: center top;
		animation:
			bd-in 1.8s var(--ease-out) both,
			bd-drift 24s ease-in-out 1.8s infinite alternate;
	}

	.fade {
		position: absolute;
		inset: 0;
		background: linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0) 5.5rem);
	}

	.fade.foot {
		background:
			linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0) 5.5rem),
			linear-gradient(transparent 50%, var(--bg) 100%);
	}

	@keyframes bd-in {
		from { opacity: 0; transform: scale(1.3); }
		to { opacity: 1; transform: scale(1.06); }
	}

	@keyframes bd-drift {
		from { transform: scale(1.06) translate(0, 0); }
		to { transform: scale(1.16) translate(-2.5%, 1.5%); }
	}

	@media (prefers-reduced-motion: reduce) {
		img { animation: none; }
	}
</style>
