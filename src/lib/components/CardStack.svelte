<script lang="ts">
	import { onMount, createEventDispatcher, tick } from "svelte";
	import ProgressDots from "$lib/components/ui/ProgressDots.svelte";
	import { UNICODE } from "$lib/utils/format";

	export let totalCards: number;
	export let onCardChange: ((index: number) => void) | undefined = undefined;

	const dispatch = createEventDispatcher<{ cardChange: { index: number } }>();

	let currentCard = 0;
	let isTransitioning = false;
	let containerEl: HTMLDivElement;

	// Touch handling
	let touchStartY = 0;
	let touchStartX = 0;
	let lastTouchNavigation = 0;

	function goToCard(index: number) {
		if (isTransitioning || index < 0 || index >= totalCards) return;
		if (index === currentCard) return;

		isTransitioning = true;
		currentCard = index;
		if (onCardChange) onCardChange(index);
		dispatch("cardChange", { index });

		setTimeout(() => {
			isTransitioning = false;
		}, 500);
	}

	// Short screens: shrink a card whose content is taller than the space between
	// the progress bar and the nav buttons, instead of letting it run under them.
	function fitActiveCard() {
		const inner = containerEl?.querySelector<HTMLElement>(
			".card-wrapper.active .card-base > .card-content, .card-wrapper.active .card-base > .content",
		);
		const scene = containerEl?.querySelector<HTMLElement>(".card-wrapper.active .card-base");
		if (scene) {
			const cs = getComputedStyle(scene);
			containerEl.style.setProperty("--chrome-ink", cs.getPropertyValue("--ink").trim() || "#fff");
			containerEl.style.setProperty("--chrome-bg", cs.getPropertyValue("--bg").trim() || "#000");
		}
		if (!inner) return;
		inner.style.zoom = "";
		const pad = scene ? getComputedStyle(scene) : null;
		const available = (scene?.clientHeight ?? window.innerHeight) - (pad ? parseFloat(pad.paddingTop) + parseFloat(pad.paddingBottom) : 150);
		const height = inner.scrollHeight;
		if (height > available) inner.style.zoom = String(Math.max(0.6, available / height));
	}

	// Refit on every card change; again after posters and fonts have loaded.
	async function fitAfterChange(_card: number) {
		await tick();
		fitActiveCard();
		setTimeout(fitActiveCard, 800);
	}
	$: if (containerEl) fitAfterChange(currentCard);

	function nextCard() {
		goToCard(currentCard + 1);
	}

	function prevCard() {
		goToCard(currentCard - 1);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === " " && (event.target as HTMLElement | null)?.closest?.("button, a, input, textarea, select")) return;
		switch (event.key) {
			case "ArrowRight":
			case "ArrowDown":
			case " ":
				event.preventDefault();
				nextCard();
				break;
			case "ArrowLeft":
			case "ArrowUp":
				event.preventDefault();
				prevCard();
				break;
		}
	}

	function handleTouchStart(event: TouchEvent) {
		touchStartY = event.touches[0].clientY;
		touchStartX = event.touches[0].clientX;
	}

	function handleTouchEnd(event: TouchEvent) {
		const touchEndY = event.changedTouches[0].clientY;
		const touchEndX = event.changedTouches[0].clientX;

		const diffY = touchStartY - touchEndY;
		const diffX = touchStartX - touchEndX;

		// Minimum swipe distance
		const minSwipe = 50;

		// Prioritize vertical swipes
		if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > minSwipe) {
			lastTouchNavigation = Date.now();
			if (diffY > 0) {
				nextCard();
			} else {
				prevCard();
			}
		}
	}

	function handleClick(event: MouseEvent) {
		// Ignore clicks on buttons or interactive elements
		if (Date.now() - lastTouchNavigation < 700) return;
		if ((event.target as HTMLElement).closest("button, a, input")) return;

		const rect = containerEl.getBoundingClientRect();
		const clickX = event.clientX - rect.left;
		const width = rect.width;

		// Click on right 60% goes forward, left 40% goes back
		if (clickX > width * 0.4) {
			nextCard();
		} else {
			prevCard();
		}
	}

	onMount(() => {
		// Focus for keyboard navigation
		containerEl?.focus();
		// Dispatch initial card event to trigger animations
		dispatch("cardChange", { index: 0 });
	});
</script>

<svelte:window on:keydown={handleKeydown} on:click={handleClick} on:resize={fitActiveCard} />

<div
	class="card-stack"
	bind:this={containerEl}
	role="region"
	aria-label="Wrapped story cards"
	on:touchstart={handleTouchStart}
	on:touchend={handleTouchEnd}
>
	<!-- Cards -->
	<div class="cards-container">
		{#each Array(totalCards) as _, i}
			<div
				class="card-wrapper"
				class:active={i === currentCard}
				class:prev={i < currentCard}
				class:next={i > currentCard}
				inert={i !== currentCard}
			>
				<slot
					currentIndex={currentCard}
					cardIndex={i}
					isActive={i === currentCard}
				/>
			</div>
		{/each}
	</div>

	<!-- Navigation overlay -->
	<div class="nav-overlay">
		<!-- Progress dots -->
		<div class="progress-container">
			<ProgressDots total={totalCards} current={currentCard} on:select={(event) => goToCard(event.detail.index)} />
		</div>

		<!-- Navigation hints -->
		<div class="nav-hints">
			{#if currentCard > 0}
				<button
					class="nav-btn prev"
					aria-label="Previous card"
					on:click|stopPropagation={prevCard}
				>
					<span class="triangle triangle-up" aria-hidden="true"></span>
				</button>
			{/if}
			{#if currentCard < totalCards - 1}
				<button
					class="nav-btn next"
					aria-label="Next card"
					on:click|stopPropagation={nextCard}
				>
					<span class="triangle triangle-down" aria-hidden="true"></span>
				</button>
			{/if}
		</div>
	</div>
</div>

<style>
	.card-stack {
		position: relative;
		width: 100%;
		height: 100vh;
		height: 100dvh;
		overflow: hidden;
		outline: none;
		background: transparent;
	}

	.cards-container {
		position: relative;
		width: 100%;
		height: 100%;
		perspective: 1400px;
		transform-style: preserve-3d;
	}

	/* Scene change: the incoming card wipes over the outgoing one like a
	   curtain; the outgoing card collapses only after it is covered. */
	.card-wrapper {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 1;
		clip-path: inset(100% 0 0 0);
		transition: clip-path 0s linear 0.75s;
	}

	.card-wrapper:not(.active) :global(button) {
		visibility: hidden;
	}

	.card-wrapper.active {
		clip-path: inset(0 0 0 0);
		pointer-events: auto;
		z-index: 10;
		transition: clip-path 0.75s cubic-bezier(0.7, 0, 0.2, 1);
	}

	.card-wrapper.prev {
		clip-path: inset(0 0 100% 0);
		z-index: 5;
	}

	@media (prefers-reduced-motion: reduce) {
		.card-wrapper, .card-wrapper.active { transition: none; }
	}

	.nav-overlay {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 100;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 1.5rem;
	}

	.progress-container {
		display: flex;
		width: fit-content;
		margin: 0 auto;
		justify-content: center;
		pointer-events: auto;
	}

	.nav-hints {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.nav-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		background: transparent;
		border: 1.5px solid color-mix(in srgb, var(--chrome-ink, #fff) 40%, transparent);
		border-radius: 50%;
		color: var(--chrome-ink, #fff);
		cursor: pointer;
		pointer-events: auto;
		transition: background 0.2s ease, color 0.2s ease, border-color 0.4s ease;
	}

	.triangle {
		width: 0;
		height: 0;
		border-left: 6px solid transparent;
		border-right: 6px solid transparent;
	}

	.triangle-up { border-bottom: 9px solid currentColor; }
	.triangle-down { border-top: 9px solid currentColor; }

	.nav-btn:hover {
		background: var(--chrome-ink, #fff);
		color: var(--chrome-bg, #000);
	}

	/* Mobile: position at bottom inline with audio controls */
	@media (max-width: 767px) {
		.nav-hints {
			position: fixed;
			bottom: 1.5rem;
			left: 50%;
			transform: translateX(-50%);
			z-index: 1000;
			margin: 0;
		}

		.nav-btn {
			width: 40px;
			height: 40px;
		}

		.nav-btn:active {
			opacity: 1;
		}
	}

	/* Desktop: show side navigation areas */
	@media (min-width: 768px) {
		.nav-btn {
			position: absolute;
			top: 50%;
			transform: translateY(-50%);
		}

		.nav-btn.prev {
			left: 2rem;
		}

		.nav-btn.next {
			right: 2rem;
		}

		.nav-hints {
			position: static;
			margin: 0;
		}
	}
</style>
