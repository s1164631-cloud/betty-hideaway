# Cyber Monet Garden · 賽博莫納花園

Interactive web demo based on the Cyber Monet Garden PRD.

## Run

```bash
npm install
npm run dev
```

## Demo features

- Immersive Monet-inspired garden with time-of-day sky (dawn / day / dusk / night)
- Capture flow: camera or image upload → Monet oil-paint filter → plant identify
- Improved local color matching (center crop, ignore foliage greens)
- Baidu plant identify: set `BAIDU_API_KEY` and `BAIDU_SECRET_KEY` in `.env` (server proxy at `POST /api/identify`)
- Confirm / correct plant name before planting
- Healing cards with flower meanings & quotes from the PRD
- Garden persistence in `localStorage`
- Soft ambient pad toggle

## Audio

- BGM playlist in `public/sounds/` — tracks change with dawn / day / dusk / night, and drizzle days add **Rainy Mood**
  - Day: Blossom, Flowers, Garden, Easy Day, Acoustic Guitar 1
  - Dusk / night: Undertow, Sleep, Easy Day, The Swan
  - Credits are listed in `public/sounds/README.md`
- Soft garden ambience (water, birds, crickets, rain, wind) plays under the music; drizzle days also loop the Thunderstorm ambience
- Extra effects: Forest Wind Summer under the music, Soft Wind and Wind Chimes on a gust, Radio Static when opening the camera or identifying
- Cat sounds: meow when clicked, purr while sleeping, footsteps while walking
- Hook: `src/hooks/useAudio.ts` · Engine: `src/lib/audio/AudioEngine.ts`
- Optional SFX in `public/sounds/` (`click.wav`, `select.wav`, `success.wav`)
- Autoplay unlocks on first interaction; BGM plays at ~35% volume and crossfades between tracks

Slogan: **每一朵花，都是一次深呼吸。**

「你的掌心可以摘下一朵花，左右揮手可以吹動整片花園。」
