<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import CardStack from "$lib/components/CardStack.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import Top5Card from "$lib/components/cards/Top5Card.svelte";
	import PosterWall from "$lib/components/ui/PosterWall.svelte";
	import PosterTapes from "$lib/components/ui/PosterTapes.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { posterUrl } from "$lib/utils/images";
	import { WRAPPED_YEAR, WRAPPED_SERVER_NAME, WRAPPED_TAGLINE } from "$lib/config";

	let username = "";
	let isLoading = false;
	let error = "";
	let serverStats: any = null;
	let statsLoading = true;
	let showUserForm = false;

	onMount(async () => {
		try {
			const response = await fetch("/api/server-stats");
			if (response.ok) serverStats = await response.json();
		} catch (e) {
			console.warn("Failed to load server stats:", e);
		} finally {
			statsLoading = false;
		}
	});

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

	$: posters = serverStats
		? [...serverStats.topShows, ...serverStats.topMovies].map(posterUrl).filter(Boolean)
		: [];
	$: totalHours = serverStats ? Math.round(serverStats.totalMinutes / 60) : 0;
	$: totalDays = serverStats ? Math.round(serverStats.totalMinutes / 1440) : 0;

	const CARD_COUNT = 6;
</script>

<svelte:head>
	<title>{WRAPPED_YEAR} Wrapped · {WRAPPED_SERVER_NAME}</title>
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
	<CardStack totalCards={CARD_COUNT} let:currentIndex let:cardIndex let:isActive>
		{#if cardIndex === 0 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Scene id="landing-intro" title="{WRAPPED_SERVER_NAME} presents" bg="var(--carbon)" accent="var(--vermilion)">
				<svelte:fragment slot="backdrop">
					<PosterWall {posters} />
					<div class="shade" aria-hidden="true"></div>
				</svelte:fragment>
				<h1 class="year font-headline">
					<span class="mask"><span style="--d:500ms">{WRAPPED_YEAR}</span></span>
				</h1>
				<span class="wrapped-word font-headline">
					<span class="mask"><span style="--d:700ms">Wrapped</span></span>
				</span>
				<p class="lead font-sub fx-fade" style="--d:1000ms">{WRAPPED_TAGLINE}</p>
				{#if !statsLoading && !serverStats}
					<button class="go" on:click={() => (showUserForm = true)}>Open my Wrapped →</button>
				{:else}
					<p class="cue label fx-fade" style="--d:1300ms">Swipe up</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 1 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Scene id="landing-days" title="This year, all of us" bg="var(--vermilion)" ink="var(--carbon-rgb)" accent="var(--carbon)">
				<PosterTapes slot="backdrop" {posters} />
				{#if statsLoading}
					<p class="label">Loading server statistics…</p>
				{:else if serverStats}
					<div class="figure">
						<strong class="big font-headline"><span class="mask"><span style="--d:300ms"><AnimatedNumber value={totalDays} duration={1400} /></span></span></strong>
						<span class="unit font-headline fx-up" style="--d:600ms">days</span>
					</div>
					<p class="lead font-sub fx-fade" style="--d:750ms">of playback on this server</p>
					<div class="stat-row">
						{#each [[totalHours, "hours"], [serverStats.totalUsers, "viewers"], [serverStats.totalMovies + serverStats.totalEpisodes, "plays"]] as [value, label], i}
							<div class="fx-up" style="--d:{900 + i * 100}ms"><strong class="font-headline">{Number(value).toLocaleString()}</strong><span class="label">{label}</span></div>
						{/each}
					</div>
				{:else}
					<p class="label">Community statistics are unavailable.</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 2 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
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

		{#if cardIndex === 3 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			{#if serverStats?.topShows?.length > 0}
				<Top5Card items={serverStats.topShows} from={0} title="Everyone's favourite series" type="shows" />
			{:else}
				<Scene id="landing-shows" title="Everyone's favourite series"><p class="label">Community statistics are unavailable.</p></Scene>
			{/if}
		{/if}

		{#if cardIndex === 4 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			{#if serverStats?.topMovies?.length > 0}
				<Top5Card items={serverStats.topMovies} from={0} title="Everyone's favourite films" type="movies" />
			{:else}
				<Scene id="landing-films" title="Everyone's favourite films"><p class="label">Community statistics are unavailable.</p></Scene>
			{/if}
		{/if}

		{#if cardIndex === 5 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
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
	.year {
		font-size: min(14rem, calc((min(100vw, 39rem) - 3rem) / 2));
		color: var(--accent);
		line-height: 0.8;
	}

	.wrapped-word {
		font-size: min(9rem, calc((min(100vw, 39rem) - 3rem) / 3.4));
		line-height: 0.85;
		color: var(--ink);
		margin-top: -0.2rem;
	}

	/* Poster wall darkens toward the type so the headline reads over it. */
	.shade {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		background: linear-gradient(to top, var(--carbon) 0%, var(--carbon) 34%, rgba(12, 11, 15, 0.55) 62%, rgba(12, 11, 15, 0.2) 100%);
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

	.stat-row strong { font-size: clamp(2rem, 9vw, 3rem); line-height: 0.85; }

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
