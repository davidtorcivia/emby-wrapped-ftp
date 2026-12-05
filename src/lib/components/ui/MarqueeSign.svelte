<script lang="ts">
	/** Main line, set in letter plaques on the rails; wraps by word. */
	export let text: string;
	/** Small line along the bottom rail. */
	export let subline = "";
	/** Delay before the first letter is hung, ms. */
	export let delay = 200;

	$: words = text.trim().split(/\s+/);
	// Tiles are sized so the name sets in at most two lines (and the longest word fits one).
	$: longest = Math.max(4, ...words.map((w) => w.length), Math.ceil(text.trim().length / 2) + 1);
	$: offsets = words.map((_, w) => words.slice(0, w).reduce((n, word) => n + word.length, 0));
</script>

<div class="sign" style="--n:{longest}" aria-label={text}>
	<span class="bulbs a" aria-hidden="true"></span>
	<span class="bulbs b" aria-hidden="true"></span>
	<div class="panel" aria-hidden="true">
		<div class="words">
			{#each words as word, w}
				<span class="word">
					{#each [...word] as ch, c}
						<span class="tile" style="--d:{delay + (offsets[w] + c) * 55}ms; --tilt:{((offsets[w] + c) * 37) % 5 - 2}deg">
							{ch}
						</span>
					{/each}
				</span>
			{/each}
		</div>
		{#if subline}<div class="sub">{subline}</div>{/if}
	</div>
</div>

<style>
	/* A theatre marquee: dark housing, a ring of chasing bulbs, a backlit panel with letter rails. */
	.sign {
		--tile: min(2.9rem, calc((min(100vw, 39rem) - 7rem) / (var(--n) * 0.95)));
		position: relative;
		display: inline-block;
		max-width: 100%;
		padding: 18px;
		background: #1b1410;
		border-radius: 12px;
		box-shadow:
			0 0 0 3px #3a2a1e,
			0 24px 60px -20px rgba(0, 0, 0, 0.8),
			0 0 70px -10px rgba(255, 196, 92, 0.45);
		animation: sign-drop 0.9s var(--ease-out) both;
		animation-delay: calc(var(--d0, 0ms));
	}

	@keyframes sign-drop {
		from { opacity: 0; transform: translateY(-40px) scale(0.94); }
	}

	/* Bulbs on all four edges; two offset sets blink in turn to read as a chase. */
	.bulbs {
		position: absolute;
		inset: 5px;
		border-radius: 9px;
		pointer-events: none;
		--bulb: radial-gradient(circle, #fff3cf 0 2.6px, #ffc45c 3.2px, transparent 4.6px);
		background:
			var(--bulb) 0 0 / 16px 9px repeat-x,
			var(--bulb) 0 100% / 16px 9px repeat-x,
			var(--bulb) 0 0 / 9px 16px repeat-y,
			var(--bulb) 100% 0 / 9px 16px repeat-y;
		animation: chase 0.9s steps(1) infinite;
	}

	.bulbs.b {
		background-position: 8px 0, 8px 100%, 0 8px, 100% 8px;
		animation-delay: 0.45s;
	}

	@keyframes chase {
		0% { opacity: 1; }
		50% { opacity: 0.25; }
	}

	.panel {
		position: relative;
		padding: 0.55rem 0.7rem 0.45rem;
		border-radius: 4px;
		background:
			repeating-linear-gradient(to bottom, transparent 0 calc(var(--tile) * 1.35 - 2px), rgba(0, 0, 0, 0.12) calc(var(--tile) * 1.35 - 2px) calc(var(--tile) * 1.35)),
			linear-gradient(#fffaf0, #f1e6cf);
		box-shadow: inset 0 0 18px rgba(255, 214, 140, 0.55);
	}

	.words {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0 calc(var(--tile) * 0.45);
	}

	.word { display: inline-flex; gap: 3px; }

	/* Each letter is its own plate, hung on the rail and swinging into place. */
	.tile {
		position: relative;
		display: inline-grid;
		place-items: center;
		width: calc(var(--tile) * 0.82);
		height: calc(var(--tile) * 1.35);
		font-family: 'Big Shoulders Display', system-ui, sans-serif;
		font-weight: 900;
		font-size: var(--tile);
		line-height: 1;
		text-transform: uppercase;
		color: #120d0a;
		/* A clear plastic letter plaque: frosted face, a bright top edge, a soft shadow on the panel. */
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.42) 55%, rgba(255, 255, 255, 0.6));
		border: 1px solid rgba(40, 28, 16, 0.18);
		border-radius: 3px;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 2px 3px rgba(60, 40, 10, 0.22);
		padding-top: 0.06em;
		transform: rotate(var(--tilt));
		transform-origin: 50% 8%;
		animation: hang 0.85s var(--ease-spring) both;
		animation-delay: var(--d);
	}

	@keyframes hang {
		0% { opacity: 0; transform: translateY(-70%) rotate(calc(var(--tilt) * 9)); }
		55% { opacity: 1; transform: translateY(4%) rotate(calc(var(--tilt) * -3)); }
		100% { transform: rotate(var(--tilt)); }
	}


	.sub {
		margin-top: 0.25rem;
		padding-top: 0.25rem;
		border-top: 2px solid rgba(0, 0, 0, 0.14);
		text-align: center;
		font-family: 'Big Shoulders Text', system-ui, sans-serif;
		font-weight: 800;
		font-size: 0.875rem;
		letter-spacing: 0.4em;
		text-transform: uppercase;
		color: #8a1d0a;
	}

	@media (prefers-reduced-motion: reduce) {
		.sign, .tile, .bulbs { animation: none; }
	}
</style>
