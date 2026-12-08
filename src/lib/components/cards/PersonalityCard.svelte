<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import { page } from "$app/stores";
	import type { Personality } from "$lib/server/profiles";

	export let personality: Personality;
	export let year: number;

	$: top = Math.max(1, 100 - personality.percentile);
	$: others = personality.groupSize - 1;
	$: ring = `Watching personality · ${$page.data.serverName || "Emby"} · ${year} · `;
	$: words = personality.name.split(" ");
</script>

<Scene id="personality-card" title="Your watching personality" bg="var(--violet)" accent="var(--lime)">
	<!-- A spinning seal in the space the type leaves. -->
	<div slot="backdrop" class="zone" aria-hidden="true">
		<div class="burst"></div>
		<div class="seal">
			<div class="seal-ring"><svg viewBox="0 0 200 200">
				<defs><path id="seal-path" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
				<text><textPath href="#seal-path" textLength="486" lengthAdjust="spacing">{ring}</textPath></text>
			</svg></div>
			<div class="core">
				<span class="label">Top</span>
				<strong class="font-headline"><AnimatedNumber value={top} duration={1400} />%</strong>
				<span class="label">of the server</span>
			</div>
		</div>
	</div>

	<h3 class="name font-headline">
		{#each words as word, i}
			<span class="mask"><span style="--d:{250 + i * 120}ms">{word}</span></span>
		{/each}
	</h3>
	<p class="line font-sub fx-fade" style="--d:650ms">{personality.line}</p>
	<p class="stat label fx-fade" style="--d:800ms">
		{personality.stat}{others > 0 ? ` · you and ${others} ${others === 1 ? "other" : "others"} here` : ""}
	</p>

	<ul class="bars">
		{#each personality.scores.slice(0, 4) as s, i}
			<li class="fx-up" style="--d:{900 + i * 90}ms">
				<span class="label">{s.label}</span>
				<span class="track"><span class="fill" style="--w:{Math.max(4, s.percentile)}%; --d:{1100 + i * 90}ms"></span></span>
			</li>
		{/each}
	</ul>
</Scene>

<style>
	.zone {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		align-self: stretch;
		margin: 0 -1.5rem 1rem;
		display: grid;
		place-items: center;
		container-type: size;
	}

	@media (min-width: 768px) {
		.zone { margin: 0 -7rem 1.5rem; }
	}

	/* Rays turning slowly behind the seal. */
	.burst {
		position: absolute;
		width: 125cqmax;
		aspect-ratio: 1;
		background: repeating-conic-gradient(rgba(255, 255, 255, 0.07) 0 6deg, transparent 6deg 18deg);
		/* Round and feathered, so no corners show as it turns. */
		border-radius: 50%;
		-webkit-mask-image: radial-gradient(closest-side, #000 35%, transparent 100%);
		mask-image: radial-gradient(closest-side, #000 35%, transparent 100%);
		will-change: transform;
		contain: strict;
		animation: spin 60s linear infinite;
	}

	.seal {
		position: relative;
		width: min(92cqmin, 17rem);
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--lime);
		color: var(--carbon);
		box-shadow: 0 0 0 6px var(--carbon), 10px 12px 0 6px var(--carbon);
		animation: stamp 0.8s var(--ease-spring) 0.15s both;
	}

	@keyframes stamp {
		from { opacity: 0; transform: scale(2.2) rotate(-25deg); }
	}

	.seal-ring {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		will-change: transform;
		animation: spin 22s linear infinite;
	}

	.seal-ring svg { width: 100%; height: 100%; display: block; }

	.seal-ring text {
		font-family: 'Big Shoulders Text', system-ui, sans-serif;
		font-weight: 800;
		font-size: 13px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		fill: currentColor;
	}

	@keyframes spin { to { transform: rotate(360deg); } }

	.core {
		display: flex;
		flex-direction: column;
		align-items: center;
		line-height: 1;
	}

	.core strong {
		font-size: min(26cqmin, 5.5rem);
		line-height: 0.85;
		padding-top: 0.06em;
	}

	.name {
		margin: 0;
		font-size: clamp(3.2rem, 17vw, 6rem);
		line-height: 0.86;
		color: var(--accent);
	}

	.line { margin: 0; font-size: 1.35rem; }

	.stat { margin: 0; color: var(--muted); }

	.bars {
		list-style: none;
		margin: 0.2rem 0 0;
		padding: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem 1.25rem;
	}

	.bars li { display: flex; flex-direction: column; gap: 0.3rem; }

	.track {
		height: 8px;
		background: var(--line);
		overflow: hidden;
	}

	.fill {
		display: block;
		height: 100%;
		width: var(--w);
		background: var(--accent);
		transform-origin: left center;
		animation: fx-grow 1.1s var(--ease-out) both;
		animation-delay: var(--d);
	}

	/* html2canvas mis-scales the curved ring text and squares off the round shadow. */
	:global(.snapshot-mode) .burst, :global(.snapshot-mode) .seal-ring { display: none; }
	:global(.snapshot-mode) .seal { box-shadow: none; border: 6px solid var(--carbon); }
	/* …and draws the big number lower than the browser does. */
	:global(.snapshot-mode) .core strong { margin-bottom: 1.4rem; }

	@media (prefers-reduced-motion: reduce) {
		.burst, .seal-ring, .seal { animation: none; }
	}
</style>
