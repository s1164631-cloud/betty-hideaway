/**
 * Audio asset paths
 * ----------------
 * Drop royalty-free / owned files here:
 *
 *   public/sounds/bgm.mp3      — Blossom, one track in the garden playlist
 *   public/sounds/bgm-*.mp3    — additional playlist tracks
 *   public/sounds/click.wav    — short UI click
 *   public/sounds/select.wav   — flower / option select
 *   public/sounds/success.wav  — plant success / confirm
 *   public/sounds/sfx-cat-*.mp3 — cat meow, purr, and footsteps
 *
 * Formats: .mp3 or .wav (also .ogg). If a file is missing,
 * Web Audio synth fallbacks play automatically.
 *
 * Optional override:
 *   VITE_BGM_URL=/sounds/bgm.mp3
 */

import { publicUrl } from '../publicUrl'

export const SOUND_DIR = publicUrl('sounds')

export const SOUND_PATHS = {
  bgm: publicUrl(import.meta.env.VITE_BGM_URL || 'sounds/bgm.mp3'),
  /** Legacy path still checked as fallback */
  bgmLegacy: publicUrl('audio/bgm.mp3'),
  click: publicUrl('sounds/click.wav'),
  select: publicUrl('sounds/select.wav'),
  success: publicUrl('sounds/success.wav'),
  thunderstorm: publicUrl('sounds/ambience-thunderstorm.mp3'),
} as const

export type SfxName = 'click' | 'select' | 'success' | 'static'
