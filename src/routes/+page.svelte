<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import CardStack from "$lib/components/CardStack.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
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
	$: posterStrip = serverStats
		? [...(serverStats.topShows || []).slice(0, 3), ...(serverStats.topMovies || []).slice(0, 3)]
		: [];

	const CARD_COUNT = 4;
</script>

<svelte:head>
	<title>{WRAPPED_YEAR} Wrapped · {WRAPPED_SERVER_NAME}</title>
</svelte:head>

{#if showUserForm}
	<div class="entry-page">
		<div class="ambient one"></div>
		<div class="ambient two"></div>

		<main class="entry-panel">
			<button class="back-link" on:click={() => (showUserForm = false)}>{UNICODE.triangleUp} community story</button>

			<div class="brand-mark">
				<span>{UNICODE.diamond}</span>
				<span>{WRAPPED_YEAR}</span>
				<span>{UNICODE.diamond}</span>
			</div>

			<h1 class="entry-title font-display">Step into<br />your year</h1>
			<p class="entry-copy">Your hours, rituals, favorites, binges, and beautifully specific habits — reconstructed as a cinematic story.</p>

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
				{#if error}<p class="error">{UNICODE.sparkle} {error}</p>{/if}
				<button class="submit" type="submit" disabled={isLoading}>
					{#if isLoading}
						<span class="loading">distilling your year</span>
					{:else}
						<span>Reveal my Wrapped</span>
						<span>{UNICODE.arrow}</span>
					{/if}
				</button>
			</form>
		</main>
	</div>
{:else}
	<CardStack totalCards={CARD_COUNT} let:currentIndex let:cardIndex let:isActive>
		{#if cardIndex === 0 && (isActive || cardIndex === currentIndex - 1)}
			<section class="landing-card intro-card">
				<div class="giant-year">
					<span class="year-shadow">{WRAPPED_YEAR}</span>
					<h1 class="font-display">{WRAPPED_YEAR}</h1>
				</div>
				<div class="wrapped-word">WRAPPED</div>
				<p class="server-name">{WRAPPED_SERVER_NAME}</p>
				<p class="landing-tagline">{WRAPPED_TAGLINE}</p>
				<div class="tap-cue">{UNICODE.triangleDown} tap to begin</div>
			</section>
		{/if}

		{#if cardIndex === 1 && (isActive || cardIndex === currentIndex - 1)}
			<section class="landing-card stats-card">
				<div class="kicker">{UNICODE.asterism} community pulse</div>
				{#if statsLoading}
					<div class="loading-state">gathering the collective year…</div>
				{:else if serverStats}
					<h2><AnimatedNumber value={totalDays} duration={1800} /><span>days</span></h2>
					<p class="lead">watched together in {WRAPPED_YEAR}</p>
					<div class="stat-row">
						<div><strong>{totalHours.toLocaleString()}</strong><span>hours</span></div>
						<div><strong>{serverStats.totalUsers}</strong><span>viewers</span></div>
						<div><strong>{(serverStats.totalMovies + serverStats.totalEpisodes).toLocaleString()}</strong><span>plays</span></div>
					</div>
				{:else}
					<div class="loading-state">community stats are unavailable</div>
				{/if}
			</section>
		{/if}

		{#if cardIndex === 2 && (isActive || cardIndex === currentIndex - 1)}
			<section class="landing-card favorites-card">
				<div class="kicker">{UNICODE.diamond} the shared canon</div>
				<h2 class="section-title font-display">What held the room</h2>
				<div class="poster-fan">
					{#each posterStrip as item, index}
						{#if item.tmdbImageUrl || item.imageUrl}
							<img
								src="/api/proxy-image?url={encodeURIComponent(item.tmdbImageUrl || item.imageUrl)}"
								alt={item.name}
								class="fan-poster poster-{index}"
							/>
						{:else}
							<div class="fan-poster poster-fallback poster-{index}">{item.name.charAt(0)}</div>
						{/if}
					{/each}
				</div>
				<div class="favorite-names">
					{#if serverStats?.topShows?.[0]}<span><b>#1 series</b> {serverStats.topShows[0].name}</span>{/if}
					{#if serverStats?.topMovies?.[0]}<span><b>#1 film</b> {serverStats.topMovies[0].name}</span>{/if}
				</div>
			</section>
		{/if}

		{#if cardIndex === 3 && (isActive || cardIndex === currentIndex - 1)}
			<section class="landing-card cta-card">
				<div class="cta-orb"></div>
				<div class="kicker">{UNICODE.sparkle} your turn</div>
				<h2 class="cta-title font-display">Your year is already written.</h2>
				<p>Now watch it unfold.</p>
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

	.kicker {
		font-family: "JetBrains Mono", monospace;
		font-size: 0.68rem;
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: var(--accent-primary);
		animation: riseIn 0.8s var(--ease-cinema) both;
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
	.loading-state { margin-top: 2rem; color: rgba(255,255,255,0.52); font-family: "JetBrains Mono", monospace; font-size: 0.75rem; animation: riseIn 0.8s var(--ease-cinema) 0.2s both; }

	.section-title { margin: 0.7rem 0 1.5rem; font-size: clamp(2rem, 8vw, 4rem); line-height: 0.9; animation: riseIn 0.8s var(--ease-cinema) 0.2s both; }
	.poster-fan { position: relative; width: min(88vw, 460px); height: clamp(230px, 43vh, 330px); animation: riseIn 0.9s var(--ease-cinema) 0.35s both; }
	.fan-poster { position: absolute; left: 50%; top: 50%; width: clamp(112px, 31vw, 170px); aspect-ratio: 2/3; object-fit: cover; border-radius: 18px; border: 1px solid rgba(255,255,255,0.16); box-shadow: 0 25px 62px rgba(0,0,0,0.52); }
	.poster-0 { transform: translate(-145%, -50%) rotate(-13deg); }
	.poster-1 { transform: translate(-110%, -55%) rotate(-7deg); z-index: 2; }
	.poster-2 { transform: translate(-50%, -58%) scale(1.08); z-index: 4; }
	.poster-3 { transform: translate(10%, -55%) rotate(7deg); z-index: 3; }
	.poster-4 { transform: translate(45%, -50%) rotate(13deg); }
	.poster-5 { transform: translate(-50%, -42%) scale(0.86) rotate(2deg); opacity: 0.72; }
	.poster-fallback {
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(145deg, rgba(0,229,255,0.28), rgba(168,85,247,0.28), rgba(255,77,141,0.2));
		color: rgba(255,255,255,0.7);
		font-family: "Unbounded", sans-serif;
		font-size: 2rem;
	}

	.favorite-names { display: flex; flex-direction: column; gap: 0.45rem; margin-top: 0.7rem; color: rgba(255,255,255,0.66); font-size: 0.83rem; animation: riseIn 0.8s var(--ease-cinema) 0.6s both; }
	.favorite-names b { color: var(--accent-primary); font-family: "JetBrains Mono", monospace; font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.12em; margin-right: 0.4rem; }

	.cta-card p { margin: 0.7rem 0 1.7rem; color: rgba(255,255,255,0.58); font-size: 1.05rem; animation: riseIn 0.8s var(--ease-cinema) 0.38s both; }
	.cta-orb { position: absolute; width: 320px; height: 320px; border-radius: 50%; background: radial-gradient(circle, rgba(0,229,255,0.17), rgba(168,85,247,0.08) 45%, transparent 72%); filter: blur(20px); animation: orbPulse 4s ease-in-out infinite alternate; }
	@keyframes orbPulse { to { transform: scale(1.14); opacity: 0.75; } }
	.cta-title { position: relative; z-index: 1; max-width: 550px; margin: 0.8rem 0 0; font-size: clamp(2.4rem, 10vw, 5.4rem); line-height: 0.88; animation: riseIn 0.8s var(--ease-cinema) 0.2s both; }
	.cta-button, .submit {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.85rem;
		border: none;
		border-radius: 999px;
		padding: 1rem 1.5rem;
		background: linear-gradient(110deg, var(--accent-primary), var(--accent-violet), var(--accent-rose));
		color: #02030a;
		font-weight: 800;
		font-size: 0.92rem;
		cursor: pointer;
		box-shadow: 0 18px 44px rgba(0,229,255,0.18), 0 8px 22px rgba(255,77,141,0.14);
		transition: transform 0.25s var(--ease-cinema), box-shadow 0.25s ease;
		animation: riseIn 0.8s var(--ease-cinema) 0.55s both;
	}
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
	.brand-mark { display: flex; justify-content: center; gap: 0.8rem; font: 0.68rem "JetBrains Mono", monospace; letter-spacing: 0.25em; color: var(--accent-primary); }
	.entry-title { margin: 1rem 0 0.65rem; font-size: clamp(2.4rem, 11vw, 4.5rem); line-height: 0.9; }
	.entry-copy { margin: 0 0 1.6rem; color: rgba(255,255,255,0.56); font-size: 0.9rem; line-height: 1.55; }
	form { text-align: left; }
	label { display: block; margin-bottom: 0.45rem; font: 0.62rem "JetBrains Mono", monospace; letter-spacing: 0.15em; text-transform: uppercase; color: rgba(255,255,255,0.46); }
	.input-shell { padding: 2px; border-radius: 18px; background: linear-gradient(110deg, rgba(0,229,255,0.55), rgba(168,85,247,0.5), rgba(255,77,141,0.48)); }
	input { width: 100%; border: 0; outline: 0; border-radius: 16px; padding: 0.95rem 1rem; background: rgba(3,4,9,0.92); color: white; font-size: 1rem; }
	input::placeholder { color: rgba(255,255,255,0.25); }
	.error { margin: 0.6rem 0 0; color: #ff8abd; font-size: 0.78rem; }
	.submit { width: 100%; margin-top: 1rem; animation: none; }
	.submit:disabled { opacity: 0.7; cursor: wait; }
	.loading { font-family: "JetBrains Mono", monospace; font-size: 0.76rem; letter-spacing: 0.08em; }

	@media (max-width: 520px) {
		.stat-row { width: 100%; gap: 0.45rem; }
		.stat-row div { flex: 1; min-width: 0; padding: 0.65rem 0.35rem; }
		.stat-row strong { font-size: 0.8rem; }
		.poster-fan { height: 250px; }
		.entry-panel { padding: 1.25rem; border-radius: 24px; }
	}
</style>
