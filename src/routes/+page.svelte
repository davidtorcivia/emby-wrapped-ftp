<script lang="ts">
	import { goto } from "$app/navigation";
	import CardStack from "$lib/components/CardStack.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import Top5Card from "$lib/components/cards/Top5Card.svelte";
	import PosterWall from "$lib/components/ui/PosterWall.svelte";
	import PosterTapes from "$lib/components/ui/PosterTapes.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { posterUrl } from "$lib/utils/images";
	import MarqueeSign from "$lib/components/ui/MarqueeSign.svelte";
	import { page } from "$app/stores";
	import { WRAPPED_YEAR } from "$lib/config";

	let username = "";
	let isLoading = false;
	let error = "";
	export let data;

	// Community stats come with the page, so the art is there at first paint.
	const serverStats: any = data.serverStats;
	let showUserForm = false;

	async function handleSubmit(event: Event) {
		event.preventDefault();
		if (!username.trim()) {
			error = "Please enter your username";
			return;
		}

		isLoading = true;
		error = "";
		try {
			const response = await fetch(`/api/validate-user?username=${encodeURIComponent(username.trim())}`);
			const data = await response.json();
			if (data.valid) {
				await goto(`/${data.userId}`);
			} else {
				error = data.error || "User not found on this server";
			}
		} catch {
			error = "Failed to connect to server";
		} finally {
			isLoading = false;
		}
	}

	// Distinct posters only; the walls and strips never show one twice.
	$: posters = serverStats
		? [...new Set<string>(serverStats.posters?.length ? serverStats.posters.map((u: string) => posterUrl({ imageUrl: u })) : [...serverStats.topShows, ...serverStats.topMovies].map(posterUrl))].filter(Boolean)
		: [];
	const yearChars = [...String(WRAPPED_YEAR)];
	const wrappedChars = [..."Wrapped"];
	$: totalHours = serverStats ? Math.round(serverStats.totalMinutes / 60) : 0;
	$: totalDays = serverStats ? Math.round(serverStats.totalMinutes / 1440) : 0;

	const CARD_COUNT = 6;
</script>

<svelte:head>
	<title>{WRAPPED_YEAR} Wrapped · {$page.data.serverName}</title>
</svelte:head>

{#if showUserForm}
	<div class="card-base scene entry" style="--bg:var(--carbon); --ink-rgb:var(--paper-rgb); --accent:var(--vermilion)">
		<PosterWall {posters} cols={4} />
		<div class="shade" aria-hidden="true"></div>
		<button class="back" on:click={() => (showUserForm = false)}>← Back</button>
		<main class="card-content">
			<h1 class="entry-title font-headline">
				<span class="mask"><span style="--d:100ms">Your {WRAPPED_YEAR}</span></span>
				<span class="mask"><span style="--d:220ms" class="accent-word">Wrapped</span></span>
			</h1>
			<form class="fx-up" style="--d:400ms" on:submit|preventDefault={handleSubmit}>
				<label class="label" for="username">Emby username</label>
				<input
					id="username"
					type="text"
					bind:value={username}
					placeholder="username"
					autocomplete="username"
					autocapitalize="none"
					spellcheck="false"
					disabled={isLoading}
				/>
				{#if error}<p class="error label">{error}</p>{/if}
				<button class="go" type="submit" disabled={isLoading}>
					{isLoading ? "Loading…" : "Open my Wrapped →"}
				</button>
			</form>
		</main>
	</div>
{:else}
	<CardStack totalCards={CARD_COUNT} let:cardIndex let:mounted>
		{#if cardIndex === 0 && mounted}
			<Scene id="landing-intro" bg="var(--carbon)" accent="var(--vermilion)">
				<svelte:fragment slot="backdrop">
					<PosterWall {posters} />
					<div class="shade" aria-hidden="true"></div>
					<div class="sign-slot"><MarqueeSign text={$page.data.serverName || "Emby"} subline="presents" /></div>
				</svelte:fragment>
				<!-- 2026 drops in digit by digit with pure GPU echo layers; WRAPPED flips up letter by letter. -->
				<h1 class="headline font-headline" aria-label="{WRAPPED_YEAR} Wrapped">
					<span class="year-wrap" aria-hidden="true">
						<span class="year echo-back">{WRAPPED_YEAR}</span>
						<span class="year echo-mid">{WRAPPED_YEAR}</span>
						<span class="year">{#each yearChars as ch, i}<span class="ch drop" style="--i:{i}">{ch}</span>{/each}</span>
					</span>
					<span class="wrapped-word" aria-hidden="true">{#each wrappedChars as ch, i}<span class="ch flip" style="--i:{i}">{ch}</span>{/each}</span>
				</h1>
				{#if !serverStats}
					<button class="go" on:click={() => (showUserForm = true)}>Open my Wrapped →</button>
				{:else}
					<p class="cue label fx-fade" style="--d:2300ms">Swipe up</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 1 && mounted}
			<Scene id="landing-days" title="This year, all of us" bg="var(--vermilion)" ink="var(--carbon-rgb)" accent="var(--carbon)">
				<PosterTapes slot="backdrop" {posters} />
				{#if serverStats}
					<div class="figure">
						<strong class="big font-headline"><AnimatedNumber value={totalDays} duration={1600} /></strong>
						<span class="unit font-headline fx-up" style="--d:500ms">days</span>
					</div>
					<p class="lead font-sub fx-fade" style="--d:650ms">of playback on this server</p>
					<div class="stat-row">
						{#each [[totalHours, "hours"], [serverStats.totalUsers, "viewers"], [serverStats.totalMovies + serverStats.totalEpisodes, "plays"]] as [value, label], i}
							<div class="fx-up" style="--d:{800 + i * 100}ms"><strong class="font-headline"><AnimatedNumber value={Number(value)} duration={1800} /></strong><span class="label">{label}</span></div>
						{/each}
					</div>
				{:else}
					<p class="label">Community statistics are unavailable.</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 2 && mounted}
			<Scene id="landing-counts" title="Films vs. episodes" bg="var(--carbon)" accent="var(--lime)">
				<!-- Split screen: the server's top film above, its top series below. -->
				<div slot="backdrop" class="split" aria-hidden="true">
					<div class="half top"><Backdrop src={serverStats?.topMovies[0]?.backdropUrl} height="100%" /></div>
					<div class="half bottom"><Backdrop src={serverStats?.topShows[0]?.backdropUrl} height="100%" /></div>
				</div>
				{#if serverStats}
					<div class="count film">
						<strong class="big font-headline"><span class="mask"><span style="--d:300ms"><AnimatedNumber value={serverStats.totalMovies} duration={1300} /></span></span></strong>
						<span class="unit font-headline fx-up" style="--d:600ms">films</span>
					</div>
					<div class="count ep">
						<strong class="big font-headline accent"><span class="mask"><span style="--d:700ms"><AnimatedNumber value={serverStats.totalEpisodes} duration={1600} /></span></span></strong>
						<span class="unit font-headline fx-up" style="--d:1000ms">episodes</span>
					</div>
				{:else}
					<p class="label">Community statistics are unavailable.</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 3 && mounted}
			{#if serverStats?.topShows?.length > 0}
				<Top5Card items={serverStats.topShows} from={0} title="Everyone's favourite series" type="shows" />
			{:else}
				<Scene id="landing-shows" title="Everyone's favourite series"><p class="label">Community statistics are unavailable.</p></Scene>
			{/if}
		{/if}

		{#if cardIndex === 4 && mounted}
			{#if serverStats?.topMovies?.length > 0}
				<Top5Card items={serverStats.topMovies} from={0} title="Everyone's favourite films" type="movies" />
			{:else}
				<Scene id="landing-films" title="Everyone's favourite films"><p class="label">Community statistics are unavailable.</p></Scene>
			{/if}
		{/if}

		{#if cardIndex === 5 && mounted}
			<Scene id="landing-cta" title="Your turn" bg="var(--vermilion)" ink="var(--carbon-rgb)" accent="var(--paper)">
				<svelte:fragment slot="backdrop">
					<PosterWall posters={[...posters].reverse()} cols={3} />
					<div class="shade warm" aria-hidden="true"></div>
				</svelte:fragment>
				<h2 class="entry-title font-headline">
					<span class="mask"><span style="--d:300ms">Your {WRAPPED_YEAR}</span></span>
					<span class="mask"><span style="--d:450ms">Wrapped</span></span>
				</h2>
				<button class="go fx-up" style="--d:750ms" on:click={() => (showUserForm = true)}>Open my Wrapped →</button>
			</Scene>
		{/if}
	</CardStack>
{/if}

<style>
	.headline { margin: 0; display: flex; flex-direction: column; }

	.ch { display: inline-block; }

	.year-wrap {
		position: relative;
		display: inline-block;
		width: fit-content;
		isolation: isolate;
	}

	.year {
		position: relative;
		display: block;
		z-index: 3;
		font-size: min(15rem, calc((min(100vw, 39rem) - 3rem) / 2.05));
		white-space: nowrap;
		color: var(--accent);
		line-height: 0.82;
		padding-top: 0.06em;
	}

	.year.echo-mid,
	.year.echo-back {
		position: absolute;
		inset: 0;
		pointer-events: none;
		will-change: transform, opacity;
	}

	.year.echo-mid {
		color: var(--paper);
		z-index: 2;
		transform: translate3d(0.035em, 0.035em, 0);
		animation: echo-show 0.4s ease 2.1s both, echo-mid 2.6s ease-in-out 2.2s infinite alternate;
	}

	.year.echo-back {
		color: var(--lime);
		z-index: 1;
		transform: translate3d(0.07em, 0.07em, 0);
		animation: echo-show 0.4s ease 2.1s both, echo-back 2.6s ease-in-out 2.2s infinite alternate;
	}

	@keyframes echo-show { from { opacity: 0; } to { opacity: 1; } }

	/* GPU-composited echo layers (replaces CPU-rasterized animated text-shadow). */
	@keyframes echo-mid {
		from { transform: translate3d(0, 0, 0); }
		to { transform: translate3d(0.035em, 0.035em, 0); }
	}

	@keyframes echo-back {
		from { transform: translate3d(0, 0, 0); }
		to { transform: translate3d(0.07em, 0.07em, 0); }
	}

	/* Each digit falls in and lands with a bounce. */
	.drop { animation: drop 0.9s var(--ease-spring) calc(1.1s + var(--i) * 0.13s) both; }

	@keyframes drop {
		0% { opacity: 0; transform: translateY(-120%) rotate(-14deg) scale(1.5); }
		55% { opacity: 1; transform: translateY(5%) rotate(3deg) scale(0.98); }
		100% { transform: none; }
	}

	.wrapped-word {
		font-size: min(9.6rem, calc((min(100vw, 39rem) - 3rem) / 3.6));
		white-space: nowrap;
		line-height: 0.85;
		color: var(--ink);
		margin-top: 0.1rem;
		perspective: 700px;
	}

	/* WRAPPED flips up off its baseline, one letter at a time. */
	.flip {
		transform-origin: 50% 100%;
		animation: flip 0.75s var(--ease-out) calc(1.75s + var(--i) * 0.06s) both;
	}

	@keyframes flip {
		from { opacity: 0; transform: rotateX(-100deg) translateY(20%); }
	}

	.sign-slot {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		margin: -2.6rem 0 auto;
	}

	@media (prefers-reduced-motion: reduce) {
		.year, .drop, .flip { animation: none; }
	}

	/* Poster wall darkens toward the type so the headline reads over it. */
	.shade {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		background: linear-gradient(to top, rgba(12, 11, 15, 0.92) 0%, rgba(12, 11, 15, 0.6) 30%, rgba(12, 11, 15, 0) 62%);
	}

	.shade.warm {
		background: linear-gradient(to top, var(--vermilion) 0%, var(--vermilion) 32%, rgba(255, 75, 31, 0.55) 62%, rgba(255, 75, 31, 0.15) 100%);
	}

	/* Films above, episodes below, each over its No. 1's art. */
	.split { position: absolute; inset: 0; z-index: 0; display: grid; grid-template-rows: 1fr 1fr; }
	.half { position: relative; overflow: hidden; }
	.half::after { content: ""; position: absolute; inset: 0; background: rgba(12, 11, 15, 0.35); }
	.half.top { animation: slide-l 1.1s var(--ease-out) both; }
	.half.bottom { animation: slide-r 1.1s var(--ease-out) 0.15s both; border-top: 3px solid var(--accent); }

	@keyframes slide-l { from { transform: translateX(-100%); } }
	@keyframes slide-r { from { transform: translateX(100%); } }

	:global(#landing-counts > .card-content) { flex: 1; justify-content: space-around; }

	@media (prefers-reduced-motion: reduce) {
		.half { animation: none !important; }
	}

	.lead { font-size: 1.35rem; color: var(--muted); margin: 0; }

	.cue { color: var(--muted); margin: 0.6rem 0 0; }

	.figure, .count {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
	}

	.big { font-size: var(--t-hero); line-height: 0.8; }

	.big :global(.animated-number) { font-family: inherit; letter-spacing: inherit; }

	.big.accent { color: var(--accent); }

	.count { flex-wrap: wrap; column-gap: 0.6rem; row-gap: 0; }
	.count .big { font-size: min(9rem, 22vw); }

	.unit { font-size: clamp(2.2rem, 10vw, 3.6rem); }

	.stat-row {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.stat-row div { display: flex; flex-direction: column; gap: 0.3rem; }

	.stat-row strong { font-size: clamp(2.4rem, 11vw, 3.6rem); line-height: 0.85; }

	.stat-row .label { color: var(--muted); }

	.entry-title {
		display: flex;
		flex-direction: column;
		font-size: clamp(4rem, 20vw, 7rem);
		margin: 0;
	}

	.entry-title .accent-word { color: var(--accent); }

	.go {
		align-self: flex-start;
		padding: 0.9rem 1.4rem 0.8rem;
		border: none;
		background: var(--ink);
		color: var(--bg);
		font-family: 'Big Shoulders Display', system-ui, sans-serif;
		font-weight: 900;
		font-size: 1.6rem;
		text-transform: uppercase;
		box-shadow: 5px 5px 0 var(--accent);
		cursor: pointer;
		transition: transform 0.2s var(--ease-out);
	}

	.go:hover:not(:disabled) { transform: translateY(-2px); }
	.go:disabled { opacity: 0.6; cursor: wait; }

	.entry { min-height: 100dvh; }

	.back {
		position: absolute;
		top: 1.5rem;
		left: 1.25rem;
		z-index: 5;
		padding: 0.45rem 0.7rem 0.35rem;
		background: var(--ink);
		border: none;
		color: var(--bg);
		font-family: 'Big Shoulders Display', system-ui, sans-serif;
		font-weight: 900;
		font-size: 1.1rem;
		text-transform: uppercase;
		cursor: pointer;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		margin-top: 0.6rem;
	}

	form label { color: var(--muted); }

	input {
		font-family: 'Big Shoulders Display', system-ui, sans-serif;
		font-weight: 800;
		text-transform: uppercase;
		font-size: 2rem;
		padding: 0.6rem 0;
		background: transparent;
		border: none;
		border-bottom: 2px solid var(--ink);
		color: var(--ink);
		outline: none;
		border-radius: 0;
	}

	input::placeholder { color: var(--line); }
	input:focus { border-bottom-color: var(--accent); }

	.error { color: var(--accent); margin: 0; }
</style>
