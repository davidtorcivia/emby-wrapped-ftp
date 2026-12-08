<script lang="ts">
	import { onMount, createEventDispatcher, tick } from "svelte";
	import ProgressDots from "$lib/components/ui/ProgressDots.svelte";

	export let totalCards: number;
	export let onCardChange: ((index: number) => void) | undefined = undefined;

	const dispatch = createEventDispatcher<{ cardChange: { index: number } }>();

	let currentCard = 0;
	/** Slide currently leaving during a transition; null at rest so GPU composites only 1 slide. */
	let outgoingCard: number | null = null;
	/** The card the last transition finished on. Slides two either side of it stay mounted; the
	   window only moves once a transition is over, so nothing is built while one is running. */
	let settledCard = 0;
	let direction: "forward" | "back" = "forward";
	/** Matches the .card-wrapper transition below. */
	const TRANSITION_MS = 700;
	let isTransitioning = false;
	let pendingFitAfterTransition = false;
	let containerEl: HTMLDivElement;

	// Touch handling
	let touchStartY = 0;
	let touchStartX = 0;
	let lastTouchNavigation = 0;

	function goToCard(index: number) {
		if (isTransitioning || index < 0 || index >= totalCards) return;
		if (index === currentCard) return;

		isTransitioning = true;
		outgoingCard = currentCard;
		direction = index > currentCard ? "forward" : "back";
		currentCard = index;
		if (onCardChange) onCardChange(index);
		dispatch("cardChange", { index });

		setTimeout(() => {
			isTransitioning = false;
			outgoingCard = null;
			settledCard = currentCard;
			if (pendingFitAfterTransition) {
				pendingFitAfterTransition = false;
				queueFit();
			}
		}, TRANSITION_MS);
	}

	// Short screens: shrink a card whose content is taller than the space between the
	// progress bar and the nav buttons. Batched write -> read -> write avoids layout thrashing.
	function fitCards() {
		if (!containerEl) return;
		if (isTransitioning) {
			pendingFitAfterTransition = true;
			return;
		}

		const scenes = [...containerEl.querySelectorAll<HTMLElement>(".card-wrapper > .card-base")];
		const entries: { scene: HTMLElement; inner: HTMLElement }[] = [];

		// Pass 1 (write): clear existing zoom
		for (const scene of scenes) {
			const inner = scene.querySelector<HTMLElement>(":scope > .card-content, :scope > .content");
			if (!inner) continue;
			if (inner.style.zoom) inner.style.zoom = "";
			entries.push({ scene, inner });
		}

		// Pass 2 (read): measure all scenes in one layout pass
		const zooms: { inner: HTMLElement; zoom: string }[] = [];
		for (const { scene, inner } of entries) {
			const pad = getComputedStyle(scene);
			const available = scene.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
			const kids = inner.children;
			let height = 0;
			for (let i = 0; i < kids.length; i++) {
				const k = kids[i] as HTMLElement;
				const bottom = k.offsetTop + k.offsetHeight;
				if (bottom > height) height = bottom;
			}
			if (height > available && available > 0) {
				zooms.push({ inner, zoom: String(Math.max(0.6, available / height)) });
			}
		}

		const activeScene = containerEl.querySelector<HTMLElement>(".card-wrapper.active > .card-base");
		let chromeInk = "";
		let chromeBg = "";
		if (activeScene) {
			const cs = getComputedStyle(activeScene);
			chromeInk = cs.getPropertyValue("--ink").trim() || "#fff";
			chromeBg = cs.getPropertyValue("--bg").trim() || "#000";
		}

		// Pass 3 (write): apply zooms and chrome colors
		for (const { inner, zoom } of zooms) {
			inner.style.zoom = zoom;
		}
		if (activeScene) {
			containerEl.style.setProperty("--chrome-ink", chromeInk);
			containerEl.style.setProperty("--chrome-bg", chromeBg);
		}
	}

	let fitQueued = false;
	function queueFit() {
		if (fitQueued) return;
		fitQueued = true;
		requestAnimationFrame(() => {
			fitQueued = false;
			fitCards();
		});
	}

	// Only refit when an image inside foreground .card-content loads (ignore background walls/strips/backdrops).
	function handleImageLoad(event: Event) {
		const target = event.target as HTMLElement | null;
		if (!target || target.tagName !== "IMG") return;
		if (target.closest(".card-content, .content")) {
			queueFit();
		}
	}

	async function fitAfterChange(_card: number) {
		await tick();
		// Update chrome ink/bg immediately without forcing full layout refit during swipe animation
		const activeScene = containerEl?.querySelector<HTMLElement>(".card-wrapper.active > .card-base");
		if (activeScene && containerEl) {
			const cs = getComputedStyle(activeScene);
			containerEl.style.setProperty("--chrome-ink", cs.getPropertyValue("--ink").trim() || "#fff");
			containerEl.style.setProperty("--chrome-bg", cs.getPropertyValue("--bg").trim() || "#000");
		}
		queueFit();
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

		const minSwipe = 50;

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
		if (Date.now() - lastTouchNavigation < 700) return;
		if ((event.target as HTMLElement).closest("button, a, input")) return;

		const rect = containerEl.getBoundingClientRect();
		const clickX = event.clientX - rect.left;
		const width = rect.width;

		if (clickX > width * 0.4) {
			nextCard();
		} else {
			prevCard();
		}
	}

	onMount(() => {
		containerEl?.focus();
		dispatch("cardChange", { index: 0 });
		queueFit();
	});
</script>

<svelte:window on:keydown={handleKeydown} on:click={handleClick} on:resize={queueFit} />

<div
	class="card-stack"
	bind:this={containerEl}
	role="region"
	aria-label="Wrapped story cards"
	on:touchstart={handleTouchStart}
	on:touchend={handleTouchEnd}
>
	<div class="cards-container" data-direction={direction} on:load|capture={handleImageLoad}>
		{#each Array(totalCards) as _, i}
			{@const isCurrent = i === currentCard}
			{@const isOutgoing = i === outgoingCard}
			<div
				class="card-wrapper"
				class:active={isCurrent}
				class:outgoing={isOutgoing}
				class:prev={i < currentCard}
				class:next={i > currentCard}
				class:dormant={!isCurrent && !isOutgoing}
				inert={!isCurrent}
			>
				<slot
					currentIndex={currentCard}
					cardIndex={i}
					isActive={isCurrent}
					mounted={isCurrent || isOutgoing || Math.abs(i - settledCard) <= 1}
				/>
			</div>
		{/each}
	</div>

	<!-- Navigation overlay -->
	<div class="nav-overlay">
		<div class="progress-container">
			<ProgressDots total={totalCards} current={currentCard} on:select={(event) => goToCard(event.detail.index)} />
		</div>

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
	}

	/* Scene change, forward: incoming card wipes up over outgoing one, which sinks back & darkens.
	   Back: outgoing card wipes down, uncovering previous card as it rises back into place. */
	.card-wrapper {
		--ease-scene: cubic-bezier(0.77, 0, 0.18, 1);
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 1;
		overflow: hidden;
		contain: layout style paint;
		transform: translate3d(0, 100%, 0);
		transition: transform 0.7s var(--ease-scene);
	}

	.card-wrapper > :global(*) {
		transform: translate3d(0, -100%, 0);
		transition: transform 0.7s var(--ease-scene);
	}

	.card-wrapper.active,
	.card-wrapper.outgoing {
		will-change: transform;
	}

	.card-wrapper.active > :global(*),
	.card-wrapper.outgoing > :global(*) {
		will-change: transform;
	}

	.card-wrapper.active > :global(*),
	.card-wrapper.prev > :global(*) {
		transform: translate3d(0, 0, 0);
	}

	/* Off-screen non-transitioning slides stay mounted (pre-decoded) but invisible so GPU composites 1 slide at rest. */
	.card-wrapper.dormant {
		visibility: hidden;
	}

	/* Dark veil over a card as it recedes. */
	.card-wrapper::after {
		content: "";
		position: absolute;
		inset: 0;
		background: #000;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.7s var(--ease-scene);
		z-index: 200;
	}

	.card-wrapper:not(.active) :global(button) {
		visibility: hidden;
	}

	.card-wrapper.active {
		transform: translate3d(0, 0, 0);
		pointer-events: auto;
		z-index: 10;
	}

	.card-wrapper.prev {
		transform: translate3d(0, -14%, 0);
		z-index: 5;
	}

	.card-wrapper.prev::after { opacity: 0.65; }

	/* Going back, the card being left sits on top while it wipes away. */
	[data-direction="back"] > .card-wrapper.next { z-index: 11; }

	/* Off-screen slides hold their entrance until they are shown. */
	.card-wrapper:not(.active) :global(*) { animation-play-state: paused !important; }

	@media (prefers-reduced-motion: reduce) {
		.card-wrapper, .card-wrapper::after, .card-wrapper > :global(*) { transition: none; }
		.card-wrapper.prev { transform: none; }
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

	@media (max-width: 600px) {
		.progress-container { width: auto; margin: 0 4rem 0 0; }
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
