import { publicUrl } from '../publicUrl'

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night'

export type GardenMood = {
  timeOfDay: TimeOfDay
  drizzle: boolean
  wind: number
}

export type BgmTrack = {
  id: string
  title: string
  artist: string
  credit: string
  src: string
  moods: Array<TimeOfDay | 'rain'>
}

export const BGM_TRACKS: BgmTrack[] = [
  {
    id: 'blossom',
    title: 'Blossom',
    artist: 'Roa Music',
    credit: 'Blossom — Roa Music (CC BY 3.0)',
    src: publicUrl('sounds/bgm.mp3'),
    moods: ['dawn', 'day'],
  },
  {
    id: 'flowers',
    title: 'Flowers',
    artist: 'FSCM Productions',
    credit: 'Flowers — FSCM Productions (CC BY 4.0)',
    src: publicUrl('sounds/bgm-flowers.mp3'),
    moods: ['dawn', 'day'],
  },
  {
    id: 'garden',
    title: 'Garden',
    artist: 'KV',
    credit: 'Garden — KV (CC BY 4.0)',
    src: publicUrl('sounds/bgm-garden.mp3'),
    moods: ['day'],
  },
  {
    id: 'undertow',
    title: 'Undertow',
    artist: 'Scott Buckley',
    credit: 'Undertow — Scott Buckley (CC BY 4.0)',
    src: publicUrl('sounds/bgm-undertow.mp3'),
    moods: ['dusk', 'night'],
  },
  {
    id: 'sleep',
    title: 'Sleep',
    artist: 'Scott Buckley',
    credit: 'Sleep — Scott Buckley (CC BY 4.0)',
    src: publicUrl('sounds/bgm-sleep.mp3'),
    moods: ['night'],
  },
  {
    id: 'rainy-mood',
    title: 'Rainy Mood',
    artist: 'FSM Team',
    credit: 'Rainy Mood — FSM Team (CC BY 3.0)',
    src: publicUrl('sounds/bgm-rainy-mood.mp3'),
    moods: ['rain'],
  },
  {
    id: 'easy-day',
    title: 'Easy Day',
    artist: 'Kevin MacLeod',
    credit: 'Easy Day — Kevin MacLeod (incompetech.com, CC BY 4.0)',
    src: publicUrl('sounds/bgm-easy-day.mp3'),
    moods: ['dawn', 'day', 'dusk'],
  },
  {
    id: 'acoustic-guitar',
    title: 'Acoustic Guitar 1',
    artist: 'Audionautix',
    credit: 'Acoustic Guitar 1 — Jason Shaw / Audionautix (CC BY 4.0)',
    src: publicUrl('sounds/bgm-acoustic-guitar.mp3'),
    moods: ['dawn', 'day'],
  },
  {
    id: 'the-swan',
    title: 'The Swan',
    artist: 'The Soundlings',
    credit: 'The Swan — The Soundlings',
    src: publicUrl('sounds/bgm-the-swan.mp3'),
    moods: ['dusk', 'night'],
  },
]

export const THUNDERSTORM_SRC = publicUrl('sounds/ambience-thunderstorm.mp3')
export const FOREST_WIND_SRC = publicUrl('sounds/ambience-forest-wind.mp3')
export const SOFT_WIND_SRC = publicUrl('sounds/sfx-soft-wind.mp3')
export const WIND_CHIMES_SRC = publicUrl('sounds/sfx-wind-chimes.mp3')
export const RADIO_STATIC_SRC = publicUrl('sounds/sfx-radio-static.mp3')
export const CAT_MEOW_SRCS = [
  publicUrl('sounds/sfx-cat-meow-a.mp3'),
  publicUrl('sounds/sfx-cat-meow-b.mp3'),
] as const
export const CAT_PURR_SRC = publicUrl('sounds/sfx-cat-purr.mp3')
export const CAT_WALK_SRC = publicUrl('sounds/sfx-cat-walk.mp3')
export const LETTER_BGM_SRC = publicUrl('sounds/bgm-santa-lucia.mp3')

export function tracksForMood(mood: GardenMood, available: Set<string>) {
  const wanted = mood.drizzle
    ? BGM_TRACKS.filter(
        (track) =>
          track.moods.includes('rain') || track.moods.includes(mood.timeOfDay),
      )
    : BGM_TRACKS.filter((track) => track.moods.includes(mood.timeOfDay))

  const playable = wanted.filter((track) => available.has(track.id))
  if (playable.length > 0) return playable
  return BGM_TRACKS.filter((track) => available.has(track.id))
}
