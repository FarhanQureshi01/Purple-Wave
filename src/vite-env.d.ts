/// <reference types="vite/client" />

interface PurpleWaveDiscoveredTrack {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  cover: string
  audio: string
  category: string
}

declare module 'virtual:purplewave-local-music' {
  export const localTracks: PurpleWaveDiscoveredTrack[]
}
