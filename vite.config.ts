import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { readdir } from 'node:fs/promises'
import { basename, extname, relative, resolve, sep } from 'node:path'
import { GEN_Z_TRENDING_CATEGORY, LOVE_VIBEZ_CATEGORY } from './src/music-categories'

const musicRoot = resolve(process.cwd(), 'public', 'music')
const virtualMusicId = 'virtual:purplewave-local-music'
const resolvedMusicId = `\0${virtualMusicId}`
const audioExtensions = new Set(['.mp3', '.m4a', '.wav', '.ogg'])
const categoryLabels: Record<string, string> = {
  pop: 'Pop',
  bollywood: 'Bollywood',
  hindi: 'Hindi',
  haryanvi: 'Haryanvi',
  punjabi: 'Punjabi',
  english: 'English',
  indian: 'Indian',
  '🎧 gen z trending hits': GEN_Z_TRENDING_CATEGORY,
  '🎧 love & vibez 💜': LOVE_VIBEZ_CATEGORY,
}
const artistNames = [
  'Atif Aslam', 'Dhanda Nyoliwala', 'Nakash Aziz', 'Vilen', 'Mannat Murad', 'Bintu Pabra',
  'KP Kundu', 'Ninja', 'Amanraj Gill', 'Prabh', 'Zain Zohaib', 'Addi Kalyan',
  'Ruchika Jangid', 'Sapna Chaudhary', 'Masoom Sharma', 'Raju Punjabi', 'KD Desirock',
  'Kishore Kumar', 'R. D. Burman', 'Kumar Sanu', 'Pranjal Dahiya', 'Swara Verma',
  'Muskan Verma', 'Jay Trak', 'Kanika Kapoor', 'Guru Randhawa',
]
const categoryRules: Array<[RegExp, string]> = [
  [/haryanvi|desirock|dhanda nyoliwala|sapna chaudhary|pranjal dahiya|masoom sharma|raju punjabi|amanraj gill|bintu pabra|kp kundu|ruchika jangid|gaadi 150/i, 'Haryanvi'],
  [/punjabi|ninja|sheran de shikaar|desi crew|prabh|mannat murad|pindujatt|kulwinder sohi|beretta|amrit maan|dr zeus|combination/i, 'Punjabi'],
  [/bollywood|afghan jalebi|ainvayi ainvayi|phantom|band baaja|love aaj kal|ajab prem|ragini mms|biwi no\.?\s*1|jhoom barabar|humshakals|chori chori|rowdy rathore|khakee|yeh jawaani|hasee toh phasee|kalank|r\.?\s*rajkumar|pardes|pyaar kiya|gadar|phata poster|raees|ramaiya vastavaiya|student of the year|desi boyz|rustom|dharmatma|emraan hashmi|imraan hashmi|baby doll|bol na halke halke|caller tune|chunnari chunnari|dekhne walon|dhadhang|dil dooba|dilliwa?li girlfriend|dilruba dilnasheen|drama queen|first class|gandi baat|ghagra|jabra fan|jeene laga hoon|kukkad|kya khoob lagti ho|main nikla gaddi leke|main rang sharbaton ka|make some noise for desi boyz|o o jaane jaana|radha|sun meri shehzadi|tere sang yaara|tu mere agal bagal hai|yeh dil deewana|zaalima|chupke se|kya mujhe pyaar hai|mann mera|gajendra verma/i, 'Bollywood'],
  [/hindi|kishore kumar|kumar sanu|old is gold|nee[l]?e nee[l]?e ambar|saagar jaisi|90.?s hits|aye khuda|sun meri shehzadi|kya cheez ho tum|saiyaara|kisi shayar/i, 'Hindi'],
  [/pop|vilen|kanika kapoor|guru randhawa|ishare tere/i, 'Pop'],
  [/english/i, 'English'],
]
const cleanSuffixes = [
  /\(\s*\d+\s*k(?:bps)?\s*\)/gi,
  /\[\s*\d+\s*k(?:bps)?\s*\]/gi,
  /\((?:mp3\.pm|koshalworld\.com|paglasongs|pendujatt\.com\.se)\)/gi,
  /\b(?:official|full|lyrical)\s+(?:hd\s+)?(?:music\s+)?video\b/gi,
  /\b(?:official\s+audio|video\s+song|full\s+song|music\s+video)\b/gi,
  /\b\d+\s*kbps\b/gi,
  /\b(?:samvee|revibe|jukebox)\b.*$/gi,
]

async function findAudioFiles(directory: string): Promise<string[]> {
  let entries
  try {
    entries = await readdir(directory, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) return findAudioFiles(path)
    return audioExtensions.has(extname(entry.name).toLowerCase()) ? [path] : []
  }))
  return nested.flat()
}

function categoryFor(filePath: string, relativePath: string): string {
  const folders = relativePath.split('/').slice(0, -1).reverse()
  const folderCategory = folders.find((folder) => categoryLabels[folder.normalize('NFKC').trim().toLowerCase()])
  if (folderCategory) return categoryLabels[folderCategory.normalize('NFKC').trim().toLowerCase()]
  const filename = basename(filePath, extname(filePath)).replace(/[_]+/g, ' ')
  return categoryRules.find(([pattern]) => pattern.test(filename))?.[1] ?? 'Unsorted'
}

function getDisplayName(filePath: string) {
  const rawFilename = basename(filePath, extname(filePath))
  const filename = rawFilename.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()
  const cleaned = cleanSuffixes.reduce((name, pattern) => name.replace(pattern, ''), filename).replace(/\s+/g, ' ').trim()
  const numberedTrack = cleaned.match(/^(\d{1,2})\.\s*(.+?)\s+-\s+(.+)$/)
  if (numberedTrack) {
    return {
      title: `${numberedTrack[1].padStart(2, '0')}. ${numberedTrack[2].trim()}`,
      artist: numberedTrack[3].trim(),
    }
  }
  const titleChunk = rawFilename.split(/_{2,}/).find(Boolean)?.replace(/_/g, ' ').trim()
  const embeddedArtist = artistNames.find((artist) => new RegExp(`\\b${artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(filename))
  if (titleChunk && titleChunk !== rawFilename && embeddedArtist) {
    const title = cleanSuffixes.reduce((name, pattern) => name.replace(pattern, ''), titleChunk).trim()
    return { title, artist: embeddedArtist }
  }
  const separator = cleaned.indexOf(' - ')
  if (separator <= 0) {
    const artistPosition = artistNames
      .map((artist) => ({ artist, index: cleaned.toLowerCase().indexOf(artist.toLowerCase()) }))
      .filter(({ index }) => index >= 0)
      .sort((first, second) => first.index - second.index)[0]
    if (!artistPosition) return { title: cleaned, artist: 'Unknown artist' }
    const title = cleaned.slice(0, artistPosition.index).trim() || cleaned.slice(artistPosition.index + artistPosition.artist.length).replace(/^[\s-]+/, '').trim()
    return { title: title || cleaned, artist: cleaned.slice(artistPosition.index).trim() }
  }
  const left = cleaned.slice(0, separator).trim()
  const right = cleaned.slice(separator + 3).trim()
  const rightArtist = artistNames.find((artist) => new RegExp(`^${artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(right))
  const leftArtist = artistNames.find((artist) => new RegExp(`^${artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(left))
  if (rightArtist) return { title: left, artist: right.replace(/\b(?:official|full|lyrical)\s+(?:music\s+)?video\b/gi, '').trim() }
  if (leftArtist) return { title: right, artist: left }
  return { title: right, artist: left }
}

async function loadMusicModule() {
  const files = await findAudioFiles(musicRoot)
  const songs = files.map((filePath) => {
    const relativePath = relative(musicRoot, filePath).split(sep).join('/')
    const { title, artist } = getDisplayName(filePath)
    return {
      id: relativePath.toLowerCase(),
      title,
      artist,
      album: 'Single',
      duration: 0,
      cover: '',
      audio: `music/${relativePath.split('/').map(encodeURIComponent).join('/')}`,
      category: categoryFor(filePath, relativePath),
    }
  }).sort((first, second) => first.category.localeCompare(second.category) || first.title.localeCompare(second.title, undefined, { numeric: true }))
  return `export const localTracks = ${JSON.stringify(songs)}`
}

function localMusicPlugin(): Plugin {
  return {
    name: 'purplewave-local-music',
    resolveId(id) {
      return id === virtualMusicId ? resolvedMusicId : null
    },
    load(id) {
      if (id === resolvedMusicId) return loadMusicModule()
    },
    configureServer(server) {
      server.watcher.add(musicRoot)
      const refreshMusic = (changedPath: string) => {
        const normalizedPath = changedPath.replace(/\\/g, '/')
        const normalizedRoot = musicRoot.replace(/\\/g, '/')
        if (!normalizedPath.startsWith(`${normalizedRoot}/`) || !audioExtensions.has(extname(changedPath).toLowerCase())) return
        const module = server.moduleGraph.getModuleById(resolvedMusicId)
        if (module) server.moduleGraph.invalidateModule(module)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', refreshMusic)
      server.watcher.on('unlink', refreshMusic)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), localMusicPlugin()],
})
