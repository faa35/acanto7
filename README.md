# Acanto7: my portfolio

**Live:** [acanto7.vercel.app](https://acanto7.vercel.app)

My personal site: who I am, what I have built, and a few small pixel toys.

## In there I got:

- **Home:** intro, resume, live Discord status, 3D map of SFU, what I'm listening to, GitHub / LinkedIn / Instagram, the tools I use, a hanging spider, and a clock made of tiny people.
- **Projects:** my 8 coding projects and my GitHub contribution graph.
- **Beyond the Code:** non-coding work (an ArcGIS StoryMap).
- **Pixel:** an AI chatbot that answers questions about me.
- **Pixel critters** on every page (bees by day, fireflies by night), a light/dark theme, and it works on phone, tablet and desktop.

## How it got here

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 1000}}}%%
flowchart TD
    A["Idea: a portfolio that shows what I'm doing live"] --> B["v1 website on Vercel (Next.js + React)"]
    B --> C["Needed secret API keys, and thought Vercel couldn't run a backend"]
    C --> D["Built my own Spring Boot backend on Render (acanto7.onrender.com)"]
    D --> E["Render's free plan sleeps, so renderRunning.py pinged it every 40 s"]
    E --> F["Moved the keys to a hidden /api/details page on Journey Genie v2 (already on Render)"]
    F --> G["Problems: keys visible to anyone, slow wake-ups, localhost blocked"]
    G --> H["Found out Vercel runs backend code too (Next.js API routes)"]
    H --> I["v2: everything on Vercel, keys in environment variables"]
    I --> J["Redesign, new pages, pixel critters, Pixel chatbot, GitHub graph"]
    J --> K["Dec 2026: Last.fm API went Pro-only, so music moved back to Spotify"]
```

### 1. The idea (Fall 2024)

I wanted more than a list of links. The site shows what I'm doing right now: my Discord status, the song I'm playing, a 3D map of my school, and an AI that can answer questions about me.

### 2. v1: the first website

- Built with Next.js, React, TypeScript and Tailwind CSS, hosted on Vercel.
- **Music:** tried Spotify first, couldn't keep it working, so I switched to Last.fm (the whole story is in chapter 6).
- **Chatbot:** started with Google Gemini, then moved to OpenAI.

### 3. The backend problem

Discord, Last.fm, Maps and the AI all need secret API keys. I thought Vercel could only host the website itself, so the keys had to live somewhere else.

- **Dec 2024:** I built a small **Spring Boot backend on Render** (the Java code in this repo). The site asked `acanto7.onrender.com/api/details` for its keys.
- Render's free plan falls asleep after a while, so `renderRunning.py` pinged it every 40 seconds to keep it awake.
- **Jan 2025:** my **Journey Genie v2** app was already running on Render, and I was paying for it. So I added a **hidden `/api/details` page** there and pointed the portfolio at it: one server, no extra cost.

### 4. Why that wasn't great

- Anyone could open that page and see my keys.
- When the server was asleep, cards loaded late or not at all.
- It blocked `localhost` (CORS), so testing on my laptop broke.

### 5. v2: everything on Vercel (Nov 2026)

Turns out Vercel runs backend code too, as **Next.js API routes**. So I:

- moved every API call into `frontend/src/app/api/` (`/api/lastfm`, `/api/chat`, `/api/github`);
- put the keys in Vercel environment variables, so they never reach the browser;
- stopped using Render and the Java backend.

Then I redesigned the whole site:

- **Look:** warm paper / charcoal colours, serif fonts, square cards and a fixed sidebar.
- **Every screen:** every card shows on phone, tablet and desktop, with a menu on phones.
- **Fonts:** self-hosted, because downloading them from Google Fonts kept failing.
- **3D map:** moved from Google's "alpha" version to "beta" to get rid of the "alpha channel" banner.
- **Projects:** a tile grid plus my GitHub contribution graph, and a new **Beyond the Code** page.
- **Pixel critters** ([piixpal](https://github.com/diiviikk5/Piixpal)): a spider, Lurk, bees and fireflies, Pip the bird, Moss the mushroom, a bug on GitHub, and a crowd that spells the time.
- **Pixel, the new chatbot:**
  - It searches my notes file (`about-me.md`) on the server for free, then sends only the best parts to OpenAI.
  - Answers are short, stream in word by word, repeated questions are cached, and there's a rate limit, so it stays cheap.

### 6. The music card: Spotify, then Last.fm, then Spotify again

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 1000}}}%%
flowchart TD
    S1["Fall 2024: tried the Spotify API, gave up (its login lasts only 1 hour)"] --> L["Dec 2024 to Nov 2026: Last.fm API, free, for about 2 years"]
    L --> P["Dec 1, 2026: Last.fm API now needs a Pro subscription"]
    P --> S2["Dec 2026: Spotify API again, with Premium and a refresh token"]
```

**Fall 2024: Spotify (didn't work out)**

- I wanted the card to show what I'm playing on Spotify, so I tried the Spotify Web API first.
- Spotify's login (an "access token") only lasts **1 hour**. To keep it fresh you need a server that trades a "refresh token" for a new login. Back then my site had no backend (I thought Vercel couldn't run one), so the card broke every hour and I gave up on it.

**Dec 2024 to Nov 2026: Last.fm (about 2 years)**

- I connected Spotify to **Last.fm**, which records ("scrobbles") every song I play.
- Last.fm's API only needed one free key that never expires, so the card asked Last.fm for my latest song instead. That worked for almost two years.

**Dec 1, 2026: Last.fm went Pro-only**

- Last.fm changed its rules: keys from free accounts can now only scrobble, and reading your songs back needs **Last.fm Pro**.
- The card started failing with "Pro Required" and just said "Music is taking a break", so I removed Last.fm from the site.

**Dec 2026: back to Spotify, directly**

- Since Feb 2026, Spotify only lets developer apps work while the app owner has **Spotify Premium**. I already have Premium Student, so I went back to Spotify's own API.
- The 1-hour problem is solved this time, because v2 has a backend (Vercel API routes):
  - `/api/spotify` keeps a long-lived **refresh token** (made once with `npm run spotify:token`);
  - whenever the 1-hour login runs out, it gets a new one by itself.
- It asks Spotify for the song **playing right now** (or the **last played** one), so it's more accurate than Last.fm and has proper album covers.
- New: a **progress bar** while a song plays (`00:47 ━━━── 02:33`). It ticks every second on its own and picks up the next song within a couple of seconds.
- The card checks for a new song every 20 seconds.

## How it works now

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 1000}}}%%
flowchart LR
    V["Visitor"] --> P["Website on Vercel"]
    P --> R["API routes on Vercel (keys stay here)"]
    R --> L["Spotify: now playing"]
    R --> O["OpenAI: Pixel chatbot"]
    R --> G["GitHub: contribution graph"]
    P --> D["Lanyard: Discord status"]
    P --> M["Google Maps 3D"]
```

## Why are there two parts in this repo?

| Part | What it is | Used now? |
| --- | --- | --- |
| `frontend/` | the website (pages, API routes, cards, chatbot) | yes, deployed on Vercel |
| `src/`, `pom.xml`, `Dockerfile`, `mvnw`, `renderRunning.py` | the old Spring Boot backend from v1 (Render) | no, kept for history |

Both parts are on GitHub. The old backend's `/api/details` now only returns public info (no keys).

## Where things come from

| Thing | From |
| --- | --- |
| Discord status | [Lanyard](https://github.com/Phineas/lanyard) + profile badges from [dcdn.dstn.to](https://dcdn.dstn.to) |
| Now playing | [Spotify Web API](https://developer.spotify.com/documentation/web-api) |
| 3D map | [Google Maps JavaScript API](https://developers.google.com/maps/documentation/javascript) (3D maps) |
| AI chatbot | [OpenAI API](https://platform.openai.com) |
| GitHub graph | my public [GitHub](https://github.com/faa35) contribution calendar |
| Pixel critters, crowd, robot | [piixpal](https://github.com/diiviikk5/Piixpal) (MIT) |
| Animated icons | [Lottie](https://github.com/airbnb/lottie-web) animations from [LottieFiles](https://lottiefiles.com) |
| Fade-in effect | [Magic UI](https://magicui.design) + [Framer Motion](https://www.framer.com/motion/) |
| Light/dark theme | [next-themes](https://github.com/pacocoursey/next-themes) |
| Icons | [react-icons](https://react-icons.github.io/react-icons/) |
| Fonts | Newsreader, Instrument Serif, JetBrains Mono, Silkscreen from [Google Fonts](https://fonts.google.com) (self-hosted); Silka from [Atipo Foundry](https://www.atipofoundry.com) |
| StoryMap | [ArcGIS StoryMaps](https://storymaps.arcgis.com/stories/0b571550b7c54ea5a4ad96a2e879acf9) |
| Favicon | [Flaticon](https://www.flaticon.com) icon, made with [RealFaviconGenerator](https://realfavicongenerator.net) |

## Run it locally

```bash
cd frontend
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev                  # http://localhost:3000
```

| Variable | For |
| --- | --- |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` | now playing (see below) |
| `OPENAI_API_KEY` (optional `OPENAI_MODEL`, default `gpt-4o-mini`) | chatbot |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 3D map (restrict it to your domain in Google Cloud) |
| `NEXT_PUBLIC_DISCORD_USER_ID`, `GITHUB_USERNAME` | optional, default to mine |

On Vercel, add the same variables in **Project → Settings → Environment Variables**.

### Spotify setup (once)

1. Make an app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) (Web API). Spotify needs the app owner to have Premium.
2. In the app's settings, add the redirect URI `http://127.0.0.1:8888/callback`, and add your own account under **User Management**.
3. Put the app's Client ID and Client Secret in `frontend/.env.local` as `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`.
4. Run `npm run spotify:token` in `frontend/` and sign in. It saves `SPOTIFY_REFRESH_TOKEN` into `.env.local`.
5. Copy the three values to Vercel and redeploy.

If the card ever says "Music is taking a break", check that Premium is active, or run step 4 again.

### Test it on your phone locally

Check the local site on a real phone before pushing (touch, small screen).

![Run ipconfig, copy the Wi-Fi IPv4 address, and use it instead of localhost](docs/test-on-phone.webp)

1. Put the laptop and the phone on the **same Wi-Fi**.
2. Run `npm run dev` in `frontend/`.
3. Run `ipconfig` and copy the **IPv4 Address** under **Wireless LAN adapter Wi-Fi**.
4. On the phone, open that address with `:3000`, for example `http://192.168.1.250:3000`.

If it doesn't open:

- In Windows, set that Wi-Fi to **Private** (Settings → Network & internet → Wi-Fi), or allow Node.js through the firewall.
- Try `npm run dev -- -H 0.0.0.0`.
- University Wi-Fi often blocks this. Use your phone's hotspot instead, or VS Code's **Ports** tab → **Forward a Port** → `3000`.

The address changes on every network, so check `ipconfig` each time. The 3D map stays blank here, because its key only allows the live site and `localhost`.

## Update my info

- What the chatbot knows: `frontend/src/data/about-me.md`
- Projects and Beyond the Code: `frontend/src/data/projects.ts`
