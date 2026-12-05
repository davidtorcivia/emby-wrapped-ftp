# Emby Wrapped

A Spotify Wrapped-style year in review for your Emby media server: a swipeable, full-screen story of your 2026 in shows and films, with your server's artwork on every slide and motion that never sits still. It can also count plays from a Jellyfin server alongside Emby.

![Emby Wrapped](https://img.shields.io/badge/Emby-Wrapped-1db954?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)
![SvelteKit](https://img.shields.io/badge/SvelteKit-FF3E00?style=for-the-badge&logo=svelte&logoColor=white)

## Screenshots

<p align="center">
  <img src="docs/screenshots/landing.jpg" width="200" alt="The 2026 Wrapped landing page under a theatre marquee" />
  <img src="docs/screenshots/year-on-screen.jpg" width="200" alt="Your year on screen: total hours under a cinema screen" />
  <img src="docs/screenshots/top-series.jpg" width="200" alt="Your most-watched series" />
</p>
<p align="center">
  <img src="docs/screenshots/when-you-watch.jpg" width="200" alt="When you watch: viewing by hour of day" />
  <img src="docs/screenshots/awards.jpg" width="200" alt="Your 2026 awards: a turning carousel of gold coins" />
  <img src="docs/screenshots/personality.jpg" width="200" alt="Your watching personality" />
</p>

## Features

Each viewer gets a story of about sixteen full-screen slides:

- **Your year on screen** - total watch time, on a cinema screen that cycles through the year's titles
- **Most-watched series and film** - your No. 1s, with their artwork, and your full top fives
- **Genres** - what you watched most, by share of your time
- **Your awards** - most rewatched, most-watched actor and director, highest rated, guilty pleasure, comfort watch, after-midnight pick, right on time, time traveller, longest film, one and done, and favourite decade, presented as a turning carousel of gold coins
- **When you watch** - your peak hours and busiest day of the week
- **Month by month** and **your longest binge**
- **First and last** - the first and last things you played this year
- **Your watching personality** - which of seven viewer types you are, measured against everyone on your server
- **Your viewing twin** - the person on your server whose taste is closest to yours
- **End credits** - the year in numbers

The landing page shows the whole server's year: everyone's combined hours and the most-watched titles, under a theatre marquee with your server's name.

Every slide has a **Share** button that saves it as an image. No backdrop repeats across a story, and if you also run Jellyfin, those plays count too (see [Configuration](#configuration)).

## Requirements

### Emby Server Setup

1. **Emby Server** - Version 4.7+ recommended
2. **Playback Reporting Plugin** (Required)
   - Go to Emby Dashboard → Plugins → Catalog
   - Search for "Playback Reporting"
   - Install and restart Emby server
   - This plugin tracks detailed playback history needed for stats

3. **API Key**
   - Go to Emby Dashboard → API Keys
   - Create a new API key for "Emby Wrapped"
   - Copy the key for configuration

### Jellyfin (Optional)

To count plays from a Jellyfin server as well, install the **Playback Reporting** plugin there too and create a Jellyfin API key (Dashboard → API Keys). Jellyfin plays are matched to the same titles in your Emby library, so artwork and details still come from Emby.

## Quick Start with Docker (Recommended)

### Option 1: Using Pre-built Image (Easiest)

1. Create a directory for your setup:
```bash
mkdir emby-wrapped && cd emby-wrapped
```

2. Create a `docker-compose.yml` file:
```yaml
version: '3.8'
services:
  emby-wrapped:
    image: ghcr.io/davidtorcivia/emby-wrapped-ftp:latest
    container_name: emby-wrapped
    ports:
      - "3000:3000"
    environment:
      - EMBY_URL=http://your-emby-server:8096
      - EMBY_API_KEY=your-api-key-here
      - TMDB_API_KEY=  # Optional: for enhanced poster images
      - PUBLIC_URL=    # Optional: for share links
      - JELLYFIN_URL=      # Optional: also count plays from a Jellyfin server
      - JELLYFIN_API_KEY=
      - JELLYFIN_USER_MAP= # Optional: jellyfinName=embyName,... where usernames differ
    volumes:
      - ./music:/app/static/music:ro  # Optional: custom background music
    restart: unless-stopped
```

3. Run:
```bash
docker-compose up -d
```

4. Access at `http://localhost:3000`

### Option 2: Build from Source

1. Clone the repository:
```bash
git clone https://github.com/davidtorcivia/emby-wrapped-ftp.git
cd emby-wrapped-ftp
```

2. Create your environment file:
```bash
cp .env.example .env
```

3. Edit `.env` with your Emby server details:
```env
EMBY_URL=http://your-emby-server:8096
EMBY_API_KEY=your-api-key-here
# Optional
TMDB_API_KEY=
PUBLIC_URL=
```

4. Build and run:
```bash
docker-compose up -d --build
```

5. Access at `http://localhost:3000`

### Updating

**Pre-built image:**
```bash
docker-compose pull && docker-compose up -d
```

**From source:**
```bash
git pull && docker-compose up -d --build
```

## Local Development

### Prerequisites

- Node.js 18+
- npm or pnpm

### Setup

1. Clone the repository:
```bash
git clone https://github.com/davidtorcivia/emby-wrapped-ftp.git
cd emby-wrapped-ftp
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Edit `.env` with your Emby server details:
```env
EMBY_URL=http://your-emby-server:8096
EMBY_API_KEY=your-api-key-here
```

5. Start development server:
```bash
npm run dev
```

6. Open `http://localhost:5173` in your browser

### Building for Production

```bash
npm run build
npm run preview
```

## Configuration

| Variable | Description | Required |
|----------|-------------|----------|
| `EMBY_URL` | Full URL to your Emby server (e.g., `http://192.168.1.100:8096`) | Yes |
| `EMBY_API_KEY` | API key from Emby Dashboard | Yes |
| `TMDB_API_KEY` | TMDB API key for enhanced poster images (get one free at themoviedb.org) | No |
| `PUBLIC_URL` | Public URL for share links (defaults to request origin) | No |
| `JELLYFIN_URL` | A Jellyfin server whose plays should count too (needs its Playback Reporting plugin; titles are matched to the Emby library) | No |
| `JELLYFIN_API_KEY` | API key from Jellyfin Dashboard → API Keys | No |
| `JELLYFIN_USER_MAP` | Users whose names differ between servers, as `jellyfinName=embyName,...` (others match by username) | No |
| `ANALYTICS_SCRIPT` | Analytics script tag (e.g., Umami, Plausible) to inject into page head | No |

## Background Music

Emby Wrapped supports custom background music during the presentation. To add your own tracks:

1. Create a `static/music/` directory in the project
2. Add MP3 files to the directory
3. Music will automatically play during the wrapped experience

For Docker deployments, mount a volume to `/app/static/music/` (see docker-compose example).

## Usage

1. Navigate to the app in your browser
2. Enter your Emby username
3. Swipe, scroll or use the arrow keys to move through your story
4. Use the Share button on any slide to save it as an image

## Tech Stack

- **Framework**: SvelteKit
- **Styling**: Tailwind CSS and component CSS
- **Animations**: CSS animations and transitions
- **Image Capture**: html2canvas
- **Fonts**: Big Shoulders Display and Big Shoulders Text

## Security Considerations

- API keys are stored server-side only and never exposed to the client
- All Emby (and Jellyfin) API requests, artwork included, are made by the server
- Stats are computed on the server and kept in a temporary cache for an hour; nothing is written to a database
- CORS is handled server-side

## Troubleshooting

### "No users found"
- Verify your `EMBY_URL` is correct and accessible
- Check that your `EMBY_API_KEY` has sufficient permissions

### Stats seem incomplete
- Make sure the **Playback Reporting** plugin is installed
- The plugin needs time to collect data - it only tracks plays after installation
- Check the date range - Emby Wrapped shows 2026 stats
- Watching on a Jellyfin server too? Set `JELLYFIN_URL` and `JELLYFIN_API_KEY` so those plays count, and map any usernames that differ with `JELLYFIN_USER_MAP`
- A title only counts from Jellyfin if the Emby library has it as well (it's matched by IMDb/TMDB/TVDB id)

### Images not loading
- Ensure your Emby server is accessible from the Emby Wrapped container/server
- Check for any firewall rules blocking the connection

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Inspired by Spotify Wrapped
- Built for the Emby community
- Uses the Emby API for data retrieval
