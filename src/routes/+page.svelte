<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import CardStack from "$lib/components/CardStack.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import Top5Card from "$lib/components/cards/Top5Card.svelte";
	import { UNICODE } from "$lib/utils/format";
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
	<div class="entry-page">
		<div class="ambient one"></div>
		<div class="ambient two"></div>

		<main class="entry-panel">
			<button class="back-link" on:click={() => (showUserForm = false)}>{UNICODE.triangleUp} community</button>


			<h1 class="entry-title font-display">Your 2026<br />Wrapped</h1>

			<form on:submit|preventDefault={handleSubmit}>
				<label for="username">Emby username</label>
				<div class="input-shell">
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
				</div>
				{#if error}<p class="error">{error}</p>{/if}
				<button class="submit" type="submit" disabled={isLoading}>
					{#if isLoading}
						<span class="Loading">Loading</span>
					{:else}
						<span>Open my Wrapped</span>
						<span>{UNICODE.arrow}</span>
					{/if}
				</button>
			</form>
		</main>
	</div>
{:else}
	<CardStack totalCards={CARD_COUNT} let:currentIndex let:cardIndex let:isActive>
		{#if cardIndex === 0 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<section class="landing-card intro-card">
				<div class="giant-year">
					<span class="year-shadow">{WRAPPED_YEAR}</span>
					<h1 class="font-display">{WRAPPED_YEAR}</h1>
				</div>
				<div class="wrapped-word">WRAPPED</div>
				<p class="server-name">{WRAPPED_SERVER_NAME}</p>
				<p class="landing-tagline">{WRAPPED_TAGLINE}</p>
				<div class="tap-cue">{UNICODE.triangleDown} Tap to begin</div>
			</section>
		{/if}

		{#if cardIndex === 1 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<section class="landing-card stats-card">
				{#if statsLoading}
					<div class="Loading-state">Loading server statistics…</div>
				{:else if serverStats}
					<h2><AnimatedNumber value={totalDays} duration={1800} /><span>days</span></h2>
					<p class="lead">watched on this server in {WRAPPED_YEAR}</p>
					<div class="stat-row">
						<div><strong>{totalHours.toLocaleString()}</strong><span>hours</span></div>
						<div><strong>{serverStats.totalUsers}</strong><span>viewers</span></div>
						<div><strong>{(serverStats.totalMovies + serverStats.totalEpisodes).toLocaleString()}</strong><span>plays</span></div>
					</div>
				{:else}
					<div class="Loading-state">Community statistics are unavailable.</div>
				{/if}
			</section>
		{/if}

		{#if cardIndex === 2 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<section class="landing-card count-card">
				{#if serverStats}
					<div class="count-pair">
						<div>
							<strong class="font-display"><AnimatedNumber value={serverStats.totalMovies} duration={1700} /></strong>
							<span>movies</span>
						</div>
						<em>+</em>
						<div>
							<strong class="font-display"><AnimatedNumber value={serverStats.totalEpisodes} duration={2100} /></strong>
							<span>episodes</span>
						</div>
					</div>
					<p>{(serverStats.totalMovies + serverStats.totalEpisodes).toLocaleString()} plays on this server</p>
				{:else}
					<div class="Loading-state">Community statistics are unavailable.</div>
				{/if}
			</section>
		{/if}

		{#if cardIndex === 3 && serverStats?.topShows?.length > 0 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Top5Card
				items={serverStats.topShows}
				title="Most-watched series"
				type="shows"
				totalCount={serverStats.totalEpisodes}
				totalLabel="episodes played"
			/>
		{/if}

		{#if cardIndex === 4 && serverStats?.topMovies?.length > 0 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<Top5Card
				items={serverStats.topMovies}
				title="Most-watched films"
				type="movies"
				totalCount={serverStats.totalMovies}
				totalLabel="movie plays"
			/>
		{/if}

		{#if cardIndex === 5 && (isActive || cardIndex === currentIndex - 1 || cardIndex === currentIndex + 1)}
			<section class="landing-card cta-card">
				<div class="cta-orb"></div>
				<h2 class="cta-title font-display">Your 2026 Wrapped</h2>
				<p>Enter your username to begin.</p>
				<button class="cta-button" on:click={() => (showUserForm = true)}>
					<span>Open my Wrapped</span>
					<span>{UNICODE.arrow}</span>
				</button>
			</section>
		{/if}

	</CardStack>
{/if}

<style>
	.landing-card {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 2rem 1.25rem;
		text-align: center;
		overflow: hidden;
	}

	@keyframes riseIn {
		from { opacity: 0; transform: translateY(18px); filter: blur(5px); }
		to { opacity: 1; transform: translateY(0); filter: blur(0); }
	}

	.giant-year { position: relative; animation: riseIn 0.9s var(--ease-cinema) 0.1s both; }
	.giant-year h1, .year-shadow {
		margin: 0;
		font-family: "Unbounded", sans-serif;
		font-size: clamp(5rem, 24vw, 11rem);
		font-weight: 800;
		line-height: 0.82;
		letter-spacing: -0.075em;
	}
	.giant-year h1 {
		background: linear-gradient(115deg, white, #8beeff 28%, #c9a5ff 55%, #ff8abd 80%, #fff0c4);
		background-size: 220% 100%;
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		animation: chroma 7s ease-in-out infinite alternate;
		filter: drop-shadow(0 0 34px rgba(0,229,255,0.18));
	}
	.year-shadow { position: absolute; left: 0.04em; top: 0.05em; color: transparent; -webkit-text-stroke: 1px rgba(255,255,255,0.12); }
	@keyframes chroma { to { background-position: 100% 50%; } }

	.wrapped-word {
		margin-top: 1rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.82rem;
		font-weight: 700;
		letter-spacing: 0.65em;
		margin-left: 0.65em;
		color: rgba(255,255,255,0.78);
		animation: riseIn 0.8s var(--ease-cinema) 0.35s both;
	}
	.server-name { margin: 1.5rem 0 0; font-family: "JetBrains Mono", monospace; font-size: 0.66rem; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(255,255,255,0.45); animation: riseIn 0.8s var(--ease-cinema) 0.5s both; }
	.landing-tagline { max-width: 410px; margin: 1rem 0 0; color: rgba(255,255,255,0.58); font-size: 0.93rem; line-height: 1.55; animation: riseIn 0.8s var(--ease-cinema) 0.62s both; }
	.tap-cue { margin-top: 2rem; font-family: "JetBrains Mono", monospace; font-size: 0.65rem; letter-spacing: 0.14em; text-transform: uppercase; color: rgba(255,255,255,0.38); animation: riseIn 0.8s var(--ease-cinema) 0.85s both, cue 1.8s ease-in-out infinite; }
	@keyframes cue { 50% { transform: translateY(5px); opacity: 0.7; } }

	.stats-card h2 {
		margin: 1rem 0 0;
		font-family: "Unbounded", sans-serif;
		font-size: clamp(5rem, 21vw, 10rem);
		line-height: 0.85;
		color: white;
		animation: riseIn 0.8s var(--ease-cinema) 0.2s both;
	}
	.stats-card h2 span { display: block; font-size: 0.17em; letter-spacing: 0.32em; color: rgba(255,255,255,0.46); }
	.lead { margin: 0.65rem 0 1.6rem; color: rgba(255,255,255,0.56); animation: riseIn 0.8s var(--ease-cinema) 0.35s both; }
	.stat-row { display: flex; gap: 0.7rem; animation: riseIn 0.8s var(--ease-cinema) 0.5s both; }
	.stat-row div { min-width: 86px; padding: 0.8rem; border-radius: 18px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); }
	.stat-row strong { display: block; font-family: "JetBrains Mono", monospace; font-size: 1.05rem; color: white; }
	.stat-row span { display: block; margin-top: 0.25rem; font-size: 0.58rem; text-transform: uppercase; letter-spacing: 0.13em; color: rgba(255,255,255,0.43); }
	.Loading-state { margin-top: 2rem; color: rgba(255,255,255,0.52); font-family: "JetBrains Mono", monospace; font-size: 0.75rem; animation: riseIn 0.8s var(--ease-cinema) 0.2s both; }

	.cta-button:hover, .submit:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 24px 54px rgba(0,229,255,0.25), 0 10px 28px rgba(255,77,141,0.2); }

	.entry-page {
		position: relative;
		min-height: 100vh;
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem;
		overflow: hidden;
	}
	.ambient { position: absolute; width: 420px; height: 420px; border-radius: 50%; filter: blur(75px); opacity: 0.18; }
	.ambient.one { left: -140px; top: -130px; background: var(--accent-primary); }
	.ambient.two { right: -150px; bottom: -150px; background: var(--accent-rose); }
	.entry-panel { position: relative; z-index: 2; width: min(100%, 440px); padding: 1.6rem; border-radius: 30px; background: rgba(6,8,18,0.68); border: 1px solid rgba(255,255,255,0.1); backdrop-filter: blur(28px) saturate(1.2); box-shadow: 0 28px 80px rgba(0,0,0,0.44), inset 0 1px 0 rgba(255,255,255,0.09); text-align: center; }
	.back-link { border: 0; background: transparent; color: rgba(255,255,255,0.42); font: 0.65rem "JetBrains Mono", monospace; letter-spacing: 0.12em; text-transform: uppercase; cursor: pointer; margin-bottom: 1.5rem; }
	.count-pair div {
		min-width: 110px;
		padding: 1.1rem;
		border-radius: 24px;
		background: linear-gradient(135deg, rgba(255,255,255,0.075), rgba(255,255,255,0.025));
		border: 1px solid rgba(255,255,255,0.09);
	}
	.count-pair strong {
		display: block;
		font-size: clamp(2.4rem, 12vw, 5.6rem);
		line-height: 0.95;
		color: white;
	}
	.count-pair span { display: block; margin-top: 0.45rem; color: rgba(255,255,255,0.52); }
	.count-pair em {
		font-style: normal;
		font-size: clamp(2rem, 8vw, 4rem);
		color: var(--accent-primary);
		opacity: 0.65;
	}
	.count-card p { margin: 0; color: rgba(255,255,255,0.6); }

	@media (max-width: 520px) {
		.stat-row { width: 100%; gap: 0.45rem; }
		.stat-row div { flex: 1; min-width: 0; padding: 0.65rem 0.35rem; }
		.stat-row strong { font-size: 0.8rem; }
		.entry-panel { padding: 1.25rem; border-radius: 24px; }
	}
</style>
