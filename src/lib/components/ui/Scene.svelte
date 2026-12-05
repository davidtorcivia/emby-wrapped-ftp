<script lang="ts">
	import ShareButton from "./ShareButton.svelte";

	/** Element id; the share export captures this element. */
	export let id: string;
	export let index = 0;
	/** Kicker text, left: "03 / {title}". */
	export let title: string;
	/** Kicker text, right. */
	export let aside = "";
	export let bg = "var(--carbon)";
	/** Ink as an "r g b" triplet (html2canvas can't parse color-mix). */
	export let ink = "var(--paper-rgb)";
	export let accent = "var(--vermilion)";
	export let extraClass = "";
	/** Bottom-anchor content on desktop too (default: centred). */
	export let anchorBottom = false;
	export let style = "";
</script>

<!-- Frame shared by every card: CardStack's fit and the share export both rely on
     .card-base > .card-content. -->
<div
	class="card-base scene {extraClass}"
	class:anchor-bottom={anchorBottom}
	{id}
	style="--bg:{bg}; --ink-rgb:{ink}; --accent:{accent}; {style}"
>
	<div class="share-container">
		<ShareButton targetId={id} fileName="emby-wrapped-{id}.png" />
	</div>

	<div class="scene-kicker label">
		<span>{index ? `${String(index).padStart(2, "0")} / ` : ""}{title}</span>
		{#if aside}<span>{aside}</span>{/if}
	</div>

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

	@media (min-width: 768px) {
		.anchor-bottom {
			justify-content: flex-end;
			padding-bottom: 5.5rem;
		}
	}
</style>
