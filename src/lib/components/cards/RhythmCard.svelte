<script lang="ts">
	import { onMount } from "svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import { UNICODE, formatDayShort, formatHour, formatMonth, formatMonthShort } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	let visible = false;
	let phase = 0;

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[0, 350, 950, 1450, 1950].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});

	$: maxHour = Math.max(...stats.heatmap.hours, 1);
	$: maxDay = Math.max(...stats.heatmap.days, 1);
	$: maxMonth = Math.max(...stats.heatmap.months, 1);
	$: hourSegments = stats.heatmap.hours.map((minutes, hour) => {
		const intensity = minutes / maxHour;
		const angle = (hour / 24) * 360 - 90;
		const innerRadius = 25;
		const outerRadius = 25 + intensity * 40;
		const startAngle = (angle - 6.6) * (Math.PI / 180);
		const endAngle = (angle + 6.6) * (Math.PI / 180);
		const x1 = 80 + innerRadius * Math.cos(startAngle);
		const y1 = 80 + innerRadius * Math.sin(startAngle);
		const x2 = 80 + outerRadius * Math.cos(startAngle);
		const y2 = 80 + outerRadius * Math.sin(startAngle);
		const x3 = 80 + outerRadius * Math.cos(endAngle);
		const y3 = 80 + outerRadius * Math.sin(endAngle);
		const x4 = 80 + innerRadius * Math.cos(endAngle);
		const y4 = 80 + innerRadius * Math.sin(endAngle);
		return {
			d: `M${x1},${y1} L${x2},${y2} L${x3},${y3} L${x4},${y4} Z`,
			opacity: 0.16 + intensity * 0.84,
			peak: hour === stats.peakHour,
			delay: hour * 28
		};
	});
	$: monthLine = stats.heatmap.months.map((minutes, index) => {
		const x = 12 + index * (176 / 11);
		const y = 58 - (minutes / maxMonth) * 44;
		return `${x},${y}`;
	}).join(" ");
	$: monthArea = `12,62 ${monthLine} 188,62`;

	function dayHeight(minutes: number): number {
		return Math.max(5, (minutes / maxDay) * 100);
	}
</script>

<div class="card-base rhythm-card" class:visible id="rhythm-card">
	<div class="share-container">
		<ShareButton targetId="rhythm-card" fileName="emby-wrapped-rhythm.png" />
	</div>

	<div class="content">
		<div class="kicker" class:show={phase >= 1}>
			<span>{UNICODE.halfMoonLeft}</span>
			<span>your rhythm</span>
			<span>{UNICODE.halfMoonRight}</span>
		</div>

		<h2 class="title font-display" class:show={phase >= 1}>When the year came alive</h2>

		<div class="rhythm-panel" class:show={phase >= 2}>
			<div class="clock-wrap">
				<svg viewBox="0 0 160 160" class="clock" aria-label="Hourly viewing pattern">
					<circle cx="80" cy="80" r="70" fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.09)" />
					{#each hourSegments as segment}
						<path
							d={segment.d}
							fill={segment.peak ? "#ffd166" : "#00e5ff"}
							class="hour-segment"
							style="opacity:{phase >= 2 ? segment.opacity : 0}; transition-delay:{segment.delay}ms"
						/>
					{/each}
					<circle cx="80" cy="80" r="24" fill="#080b16" stroke="rgba(255,255,255,0.12)" />
					<text x="80" y="77" text-anchor="middle" class="clock-value">{formatHour(stats.peakHour)}</text>
					<text x="80" y="91" text-anchor="middle" class="clock-label">peak</text>
				</svg>
			</div>

			<div class="ritual-stats">
				<div class="ritual featured">
					<span class="label">peak hour</span>
					<strong>{formatHour(stats.peakHour)}</strong>
					<span class="detail">{Math.round(stats.peakHourMinutes / 60)}h there</span>
				</div>
				<div class="ritual">
					<span class="label">best day</span>
					<strong>{formatDayShort(stats.peakDay)}</strong>
					<span class="detail">{Math.round(stats.peakDayMinutes / 60)}h total</span>
				</div>
				<div class="ritual">
					<span class="label">after midnight</span>
					<strong>{stats.lateNightPercentage}%</strong>
					<span class="detail">of your year</span>
				</div>
			</div>
		</div>

		<div class="week-panel" class:show={phase >= 3}>
			{#each stats.heatmap.days as minutes, day}
				<div class="day-column" class:peak={day === stats.peakDay}>
					<span class="day-value">{Math.round(minutes / 60)}h</span>
					<div class="day-track">
						<div class="day-bar" class:show={phase >= 3} style="height:{phase >= 3 ? dayHeight(minutes) : 5}%; transition-delay:{day * 65}ms"></div>
					</div>
					<span class="day-label">{formatDayShort(day)}</span>
				</div>
			{/each}
		</div>

		<div class="month-panel" class:show={phase >= 4}>
			<div class="month-header">
				<span>{formatMonth(stats.peakMonth)} was the peak</span>
				<strong>{Math.round(stats.peakMonthMinutes / 60)} hours</strong>
			</div>
			<svg viewBox="0 0 200 72" class="month-chart" preserveAspectRatio="none">
				<defs>
					<linearGradient id="monthFill" x1="0" x2="0" y1="0" y2="1">
						<stop offset="0%" stop-color="#00e5ff" stop-opacity="0.34" />
						<stop offset="100%" stop-color="#a855f7" stop-opacity="0" />
					</linearGradient>
					<linearGradient id="monthStroke" x1="0" x2="1">
						<stop offset="0%" stop-color="#00e5ff" />
						<stop offset="55%" stop-color="#a855f7" />
						<stop offset="100%" stop-color="#ff4d8d" />
					</linearGradient>
				</defs>
				<polygon points={monthArea} fill="url(#monthFill)" class="month-area" class:show={phase >= 4} />
				<polyline points={monthLine} fill="none" stroke="url(#monthStroke)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="month-line" class:show={phase >= 4} />
			</svg>
			<div class="month-labels">
				{#each stats.heatmap.months as _, month}
					<span class:peak={month === stats.peakMonth}>{formatMonthShort(month)}</span>
				{/each}
			</div>
		</div>

		<div class="insight" class:show={phase >= 5}>
			<span>{UNICODE.sparkle}</span>
			{stats.isWeekendWarrior ? `${stats.weekendPercentage}% of your viewing belonged to the weekend.` : stats.isNightOwl ? "Your prime time started when most people logged off." : "Your viewing rhythm was beautifully distributed."}
		</div>
	</div>
</div>

<style>
	.rhythm-card {
		padding: 2rem 1.25rem;
		opacity: 0;
		transition: opacity 0.5s ease;
	}

	.rhythm-card.visible { opacity: 1; }

	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 50; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	.content {
		position: relative;
		z-index: 2;
		width: min(100%, 480px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.9rem;
	}

	.kicker, .title, .rhythm-panel, .week-panel, .month-panel, .insight {
		opacity: 0;
		transform: translateY(18px);
		transition: all 0.62s var(--ease-cinema);
	}

	.kicker.show, .title.show, .rhythm-panel.show, .week-panel.show, .month-panel.show, .insight.show {
		opacity: 1;
		transform: translateY(0);
	}

	.kicker {
		display: flex;
		gap: 0.7rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.68rem;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: var(--accent-primary);
	}

	.title {
		margin: 0 0 0.25rem;
		font-size: clamp(1.55rem, 6vw, 2.8rem);
		line-height: 1;
		text-align: center;
	}

	.rhythm-panel {
		width: 100%;
		display: grid;
		grid-template-columns: 165px 1fr;
		gap: 1rem;
		align-items: center;
		padding: 0.9rem;
		border-radius: 26px;
		background: linear-gradient(135deg, rgba(255,255,255,0.07), rgba(255,255,255,0.025));
		border: 1px solid rgba(255,255,255,0.09);
		backdrop-filter: blur(18px);
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 18px 44px rgba(0,0,0,0.28);
	}

	.clock-wrap { width: 100%; }
	.clock { width: 100%; display: block; filter: drop-shadow(0 0 22px rgba(0,229,255,0.12)); }
	.hour-segment { transform-origin: center; transition: opacity 0.35s ease; }
	.clock-value { fill: white; font: 700 14px "Space Grotesk", sans-serif; }
	.clock-label { fill: rgba(255,255,255,0.45); font: 500 7px "JetBrains Mono", monospace; text-transform: uppercase; letter-spacing: 0.12em; }

	.ritual-stats { display: flex; flex-direction: column; gap: 0.55rem; }
	.ritual {
		display: grid;
		grid-template-columns: 1fr auto;
		column-gap: 0.7rem;
		padding: 0.62rem 0.75rem;
		border-radius: 15px;
		background: rgba(255,255,255,0.04);
		border: 1px solid rgba(255,255,255,0.065);
	}
	.ritual.featured { border-color: rgba(255,209,102,0.3); background: rgba(255,209,102,0.075); }
	.ritual .label { font-size: 0.56rem; letter-spacing: 0.13em; text-transform: uppercase; color: rgba(255,255,255,0.42); }
	.ritual strong { font-family: "JetBrains Mono", monospace; font-size: 1rem; color: white; text-align: right; }
	.ritual .detail { grid-column: 1 / -1; margin-top: 0.12rem; font-size: 0.66rem; color: rgba(255,255,255,0.46); }

	.week-panel {
		width: 100%;
		height: 112px;
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 0.45rem;
		padding: 0.75rem 0.8rem 0.55rem;
		border-radius: 20px;
		background: rgba(255,255,255,0.035);
		border: 1px solid rgba(255,255,255,0.07);
	}

	.day-column { min-width: 0; display: grid; grid-template-rows: 14px 1fr 16px; justify-items: center; gap: 0.18rem; }
	.day-value { font-family: "JetBrains Mono", monospace; font-size: 0.52rem; color: rgba(255,255,255,0.42); }
	.day-track { width: 100%; max-width: 28px; height: 100%; display: flex; align-items: flex-end; border-radius: 9px; background: rgba(255,255,255,0.035); overflow: hidden; }
	.day-bar { width: 100%; border-radius: 9px 9px 2px 2px; background: linear-gradient(180deg, #67e8f9, #6366f1); transition: height 0.8s var(--ease-cinema); box-shadow: 0 0 16px rgba(0,229,255,0.12); }
	.day-column.peak .day-bar { background: linear-gradient(180deg, #ffd166, #ff4d8d); box-shadow: 0 0 18px rgba(255,209,102,0.25); }
	.day-label { font-size: 0.57rem; color: rgba(255,255,255,0.43); }
	.day-column.peak .day-label, .day-column.peak .day-value { color: #ffd166; }

	.month-panel {
		width: 100%;
		padding: 0.85rem 0.9rem 0.45rem;
		border-radius: 20px;
		background: rgba(255,255,255,0.035);
		border: 1px solid rgba(255,255,255,0.07);
	}

	.month-header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 0.2rem; font-size: 0.7rem; color: rgba(255,255,255,0.52); }
	.month-header strong { font-family: "JetBrains Mono", monospace; color: white; font-size: 0.78rem; }
	.month-chart { width: 100%; height: 72px; display: block; overflow: visible; }
	.month-line { stroke-dasharray: 420; stroke-dashoffset: 420; transition: stroke-dashoffset 1.35s var(--ease-cinema) 0.15s; }
	.month-line.show { stroke-dashoffset: 0; }
	.month-area { opacity: 0; transition: opacity 0.8s ease 0.7s; }
	.month-area.show { opacity: 1; }
	.month-labels { display: grid; grid-template-columns: repeat(12, 1fr); font-size: 0.47rem; color: rgba(255,255,255,0.34); text-transform: uppercase; text-align: center; }
	.month-labels .peak { color: #ffd166; }

	.insight {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.65rem 0.9rem;
		border-radius: 999px;
		background: rgba(0,229,255,0.075);
		border: 1px solid rgba(0,229,255,0.16);
		font-size: 0.75rem;
		line-height: 1.3;
		color: rgba(255,255,255,0.68);
		text-align: center;
	}
	.insight span { color: var(--accent-primary); }

	@media (max-width: 470px) {
		.content { gap: 0.65rem; }
		.rhythm-panel { grid-template-columns: 132px 1fr; gap: 0.65rem; padding: 0.7rem; border-radius: 22px; }
		.ritual { padding: 0.48rem 0.55rem; }
		.ritual strong { font-size: 0.84rem; }
		.week-panel { height: 94px; padding-inline: 0.55rem; }
		.month-panel { padding-top: 0.6rem; }
		.month-chart { height: 56px; }
		.insight { font-size: 0.68rem; border-radius: 16px; }
	}
</style>
