import { localTracks } from 'virtual:purplewave-local-music'
import { musicArtworkByTrackId } from './music-artwork'
import { GEN_Z_TRENDING_CATEGORY, LOVE_VIBEZ_CATEGORY } from './music-categories'

export type Track = {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  cover: string
  audio: string
  category: string
}

export type Playlist = {
  id: string
  name: string
  description: string
  cover: string
  trackIds: string[]
  tracks?: Track[]
}

export const DEFAULT_COVER = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 400 400%22%3E%3Cdefs%3E%3ClinearGradient id=%22a%22 x2=%221%22 y2=%221%22%3E%3Cstop stop-color=%22%233b2454%22/%3E%3Cstop offset=%221%22 stop-color=%22%23130e1a%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width=%22400%22 height=%22400%22 fill=%22url(%23a)%22/%3E%3Ccircle cx=%22200%22 cy=%22200%22 r=%2290%22 fill=%22none%22 stroke=%22%23a66bd0%22 stroke-opacity=%22.45%22 stroke-width=%222%22/%3E%3Ccircle cx=%22200%22 cy=%22200%22 r=%2250%22 fill=%22%239333ea%22 fill-opacity=%22.45%22/%3E%3Ccircle cx=%22200%22 cy=%22200%22 r=%227%22 fill=%22%23e8d2ff%22/%3E%3C/svg%3E'

const covers = [
  'photo-1519608487953-e999c86e7455',
  'photo-1493225457124-a3eb161ffa5f',
  'photo-1511379938547-c1f69419868d',
  'photo-1500530855697-b586d89ba3ee',
  'photo-1516280440614-37939bbacd81',
  'photo-1506157786151-b8491531f063',
  'photo-1519681393784-d120267933ba',
  'photo-1470225620780-dba8ba36b745',
  'photo-1518837695005-2083093ee35b',
  'photo-1490730141103-6cac27aaab94',
  'photo-1483412033650-1015ddeb83d1',
  'photo-1470252649378-9c29740c9fa8',
]

const image = (id: string, width = 560) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`

export const musicCategories = [
  GEN_Z_TRENDING_CATEGORY,
  LOVE_VIBEZ_CATEGORY,
  'Hindi',
  'Haryanvi',
  'Punjabi',
  'Bollywood',
  'Indian',
  'English',
  'Pop',
  'Unsorted',
] as const

export const tracks: Track[] = localTracks.map((track) => ({
  ...track,
  cover: musicArtworkByTrackId[track.id]
    || musicArtworkByTrackId[track.id.slice(track.id.lastIndexOf('/') + 1)]
    || track.cover
    || DEFAULT_COVER,
}))

export const starterPlaylists: Playlist[] = []

export const moods = [
  { label: 'Hindi', color: 'mood-plum', cover: image(covers[11]) },
  { label: 'Haryanvi', color: 'mood-rose', cover: image(covers[10]) },
  { label: 'Punjabi', color: 'mood-indigo', cover: image(covers[4]) },
  { label: 'English', color: 'mood-indigo', cover: image(covers[5]) },
  { label: 'Indian', color: 'mood-plum', cover: image(covers[7]) },
  { label: 'Bollywood', color: 'mood-rose', cover: image(covers[4]) },
  { label: 'Pop', color: 'mood-violet', cover: image(covers[10]) },
]

export const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60).toString().padStart(2, '0')
  return `${mins}:${secs}`
}

