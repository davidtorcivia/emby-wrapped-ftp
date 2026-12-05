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
	/** Oversized backdrop numeral; defaults to the section number. Pass "" for none. */
	export let ghost: string | null = null;

	$: ghostText = ghost ?? (index ? String(index).padStart(2, "0") : "");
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

	{#if ghostText}<div class="ghost font-headline" aria-hidden="true">{ghostText}</div>{/if}
	<slot name="backdrop" />

	<div class="card-content">
		<slot />
	</div>
</div>

<style>
	/* Section numeral bleeding off the top-right: fills the open top of bottom-anchored scenes. */
	.ghost {
		position: absolute;
		top: 5.5rem;
		right: -0.06em;
		font-size: clamp(15rem, 78vw, 30rem);
		line-height: 0.8;
		color: rgb(var(--ink-rgb) / 0.09);
		pointer-events: none;
		z-index: 1;
		animation: ghost-in 1.4s var(--ease-out) both;
	}

	@keyframes ghost-in {
		from { opacity: 0; transform: translateY(8%); }
	}

	@media (max-height: 720px) {
		.ghost { font-size: clamp(11rem, 58vw, 30rem); top: 5rem; }
	}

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
