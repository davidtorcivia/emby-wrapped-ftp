<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import CardStack from "$lib/components/CardStack.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import Top5Card from "$lib/components/cards/Top5Card.svelte";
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

	$: totalHours = serverStats ? Math.round(serverStats.totalMinutes / 60) : 0;
	$: totalDays = serverStats ? Math.round(serverStats.totalMinutes / 1440) : 0;

	const CARD_COUNT = 6;
</script>

<svelte:head>
	<title>{WRAPPED_YEAR} Wrapped · {WRAPPED_SERVER_NAME}</title>
</svelte:head>

{#if showUserForm}
	<div class="card-base scene entry" style="--bg:var(--paper); --ink-rgb:var(--carbon-rgb); --accent:var(--vermilion)">
		<div class="scene-kicker label">
			<button class="back label" on:click={() => (showUserForm = false)}>← Community</button>
			<span>{WRAPPED_SERVER_NAME}</span>
		</div>
		<main class="card-content">
			<h1 class="entry-title font-headline">
				<span class="mask"><span style="--d:100ms">Your {WRAPPED_YEAR}</span></span>
				<span class="mask"><span style="--d:220ms" class="font-serif wrapped-word">Wrapped</span></span>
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
				<button class="go label" type="submit" disabled={isLoading}>
					{isLoading ? "Loading…" : "Open my Wrapped →"}
				</button>
			</form>
		</main>
	</div>
{:else}
	<CardStack totalCards={CARD_COUNT} let:currentIndex let:cardIndex let:isActive>
		{#if cardIndex === 0 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Scene id="landing-intro" title="{WRAPPED_SERVER_NAME} presents" bg="var(--carbon)" accent="var(--vermilion)">
				<h1 class="year font-headline">
					<span class="mask"><span style="--d:150ms">{WRAPPED_YEAR}</span></span>
				</h1>
				<span class="font-serif wrapped-word fx-up" style="--d:450ms">Wrapped</span>
				<p class="lead font-serif fx-fade" style="--d:700ms">{WRAPPED_TAGLINE}</p>
				{#if !statsLoading && !serverStats}
					<button class="go label" on:click={() => (showUserForm = true)}>Open my Wrapped →</button>
				{:else}
					<p class="label cue fx-fade" style="--d:1000ms">Tap or swipe to begin</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 1 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Scene id="landing-days" index={1} title="The server" bg="var(--vermilion)" ink="var(--carbon-rgb)" accent="var(--carbon)">
				{#if statsLoading}
					<p class="label">Loading server statistics…</p>
				{:else if serverStats}
					<div class="figure">
						<strong class="big font-headline"><span class="mask"><span style="--d:150ms"><AnimatedNumber value={totalDays} duration={1400} /></span></span></strong>
						<span class="font-serif unit fx-up" style="--d:450ms">days</span>
					</div>
					<p class="lead font-serif fx-fade" style="--d:600ms">watched on this server in {WRAPPED_YEAR}</p>
					<div class="stat-row">
						{#each [[totalHours, "hours"], [serverStats.totalUsers, "viewers"], [serverStats.totalMovies + serverStats.totalEpisodes, "plays"]] as [value, label], i}
							<div class="fx-up" style="--d:{800 + i * 100}ms"><strong class="font-headline">{Number(value).toLocaleString()}</strong><span class="label">{label}</span></div>
						{/each}
					</div>
				{:else}
					<p class="label">Community statistics are unavailable.</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 2 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Scene id="landing-counts" index={2} title="The server" bg="var(--cobalt)" accent="var(--lime)">
				{#if serverStats}
					<div class="count">
						<strong class="big font-headline"><span class="mask"><span style="--d:150ms"><AnimatedNumber value={serverStats.totalMovies} duration={1300} /></span></span></strong>
						<span class="font-serif unit fx-up" style="--d:400ms">films</span>
					</div>
					<div class="count">
						<strong class="big font-headline accent"><span class="mask"><span style="--d:450ms"><AnimatedNumber value={serverStats.totalEpisodes} duration={1600} /></span></span></strong>
						<span class="font-serif unit fx-up" style="--d:700ms">episodes</span>
					</div>
					<p class="label cue fx-fade" style="--d:1000ms">played on this server in {WRAPPED_YEAR}</p>
				{:else}
					<p class="label">Community statistics are unavailable.</p>
				{/if}
			</Scene>
		{/if}

		{#if cardIndex === 3 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			{#if serverStats?.topShows?.length > 0}
				<Top5Card items={serverStats.topShows} from={0} index={3} title="Server favourites" type="shows" />
			{:else}
				<Scene id="landing-shows" index={3} title="Server favourites"><p class="label">Community statistics are unavailable.</p></Scene>
			{/if}
		{/if}

		{#if cardIndex === 4 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			{#if serverStats?.topMovies?.length > 0}
				<Top5Card items={serverStats.topMovies} from={0} index={4} title="Server favourites" type="movies" />
			{:else}
				<Scene id="landing-films" index={4} title="Server favourites"><p class="label">Community statistics are unavailable.</p></Scene>
			{/if}
		{/if}

		{#if cardIndex === 5 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Scene id="landing-cta" index={5} title="Your turn" bg="var(--paper)" ink="var(--carbon-rgb)" accent="var(--vermilion)">
				<h2 class="entry-title font-headline">
					<span class="mask"><span style="--d:150ms">Your {WRAPPED_YEAR}</span></span>
					<span class="mask"><span style="--d:280ms" class="font-serif wrapped-word">Wrapped</span></span>
				</h2>
				<p class="lead font-serif fx-fade" style="--d:500ms">Enter your Emby username to begin.</p>
				<button class="go label fx-up" style="--d:650ms" on:click={() => (showUserForm = true)}>Open my Wrapped →</button>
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
		font-size: clamp(3rem, 16vw, 5.5rem);
		line-height: 0.9;
		color: var(--ink);
		margin-top: -0.4rem;
		text-transform: none;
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

	.entry-title .wrapped-word { color: var(--accent); }

	.go {
		align-self: flex-start;
		padding: 1rem 1.4rem;
		border: 1.5px solid var(--ink);
		background: var(--ink);
		color: var(--bg);
		cursor: pointer;
		transition: transform 0.2s var(--ease-out);
	}

	.go:hover:not(:disabled) { transform: translateY(-2px); }
	.go:disabled { opacity: 0.6; cursor: wait; }

	.entry { min-height: 100dvh; }

	.back {
		background: none;
		border: none;
		color: inherit;
		padding: 0;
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
