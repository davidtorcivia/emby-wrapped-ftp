<script lang="ts">
	import ShareButton from "./ShareButton.svelte";

	/** Element id; the share export captures this element. */
	export let id: string;
	/** What this card is about, set large at the top (omit when the card brings its own header). */
	export let title = "";
	export let bg = "var(--carbon)";
	/** Ink as an "r g b" triplet (html2canvas can't parse color-mix). */
	export let ink = "var(--paper-rgb)";
	export let accent = "var(--vermilion)";
	export let style = "";
</script>

<!-- Frame shared by every card: CardStack's fit and the share export both rely on
     .card-base > .card-content. -->
<div class="card-base scene" {id} style="--bg:{bg}; --ink-rgb:{ink}; --accent:{accent}; {style}">
	<div class="share-container">
		<ShareButton targetId={id} fileName="emby-wrapped-{id}.png" />
	</div>

	{#if title}<h2 class="scene-title"><span>{title}</span></h2>{/if}

	<slot name="backdrop" />

	<div class="card-content">
		<slot />
	</div>
</div>

<style>
	.share-container {
		position: absolute;
		top: 1.5rem;
		right: 1.5rem;
		z-index: 60;
	}

	:global(.snapshot-mode) .share-container {
		display: none !important;
	}
</style>
