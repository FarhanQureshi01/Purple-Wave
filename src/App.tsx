import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, AudioLines, Check, ChevronDown, ChevronLeft, ChevronRight,
  Clock3, Disc3, Heart, Home, Library, ListMusic, Menu,
  Download, Music2, Pause, Play, Plus, Repeat, Search, Shuffle, SkipBack, SkipForward, Sparkles, Volume2,
  X, Headphones, Compass, Pencil, Trash2, MoveUp, MoveDown, UserRound,
} from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { createPortal } from 'react-dom'
import Lenis from 'lenis'
import { DEFAULT_COVER, formatTime, moods, musicCategories, starterPlaylists, tracks } from './data'
import { GEN_Z_TRENDING_CATEGORY, LOVE_VIBEZ_CATEGORY } from './music-categories'
import type { Playlist, Track } from './data'

type Page = 'home' | 'explore' | 'search' | 'library' | 'liked' | 'playlist'
type SavedLibrary = { liked: string[]; recent: string[]; playlists: Playlist[]; trackMetadata: Record<string, Track> }

const STORAGE_KEY = 'purplewave-library-v3'
const initialLibrary: SavedLibrary = { liked: [], recent: [], playlists: starterPlaylists, trackMetadata: {} }
const trackIdsByFilename = new Map(tracks.map((track) => [track.id.slice(track.id.lastIndexOf('/') + 1), track.id]))
const movedDilrubaTrackId = tracks.find((track) => track.id.endsWith('/02. dilruba dilnasheen - rito riba.mp3'))?.id
const migrateTrackId = (id: string) => {
  if (id.toLowerCase() === 'bollywood/dilruba dilnasheen(koshalworld.com).mp3' && movedDilrubaTrackId) return movedDilrubaTrackId
  return id.includes('/') ? id : trackIdsByFilename.get(id) ?? id
}

function readLibrary(): SavedLibrary {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return initialLibrary
    const parsed = JSON.parse(raw) as Partial<SavedLibrary>
    const trackMetadata = parsed.trackMetadata && typeof parsed.trackMetadata === 'object'
      ? Object.fromEntries(Object.entries(parsed.trackMetadata).map(([id, track]) => [migrateTrackId(id), track]))
      : {}
    return {
      liked: Array.isArray(parsed.liked) ? parsed.liked.map(migrateTrackId) : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent.map(migrateTrackId) : [],
      playlists: Array.isArray(parsed.playlists)
        ? parsed.playlists.map((playlist) => ({ ...playlist, trackIds: playlist.trackIds.map(migrateTrackId) }))
        : starterPlaylists,
      trackMetadata,
    }
  } catch (error) {
    console.warn('Could not restore the PurpleWave guest library; using the starter library.', error)
    return initialLibrary
  }
}

function App() {
  const [introStage, setIntroStage] = useState<'skeleton' | 'logo' | 'done'>('skeleton')
  const [mobileLayout, setMobileLayout] = useState(false)
  const [page, setPage] = useState<Page>('home')
  const [library, setLibrary] = useState<SavedLibrary>(readLibrary)
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('')
  const [query, setQuery] = useState('')
  const [exploreMood, setExploreMood] = useState('All')
  const [queue, setQueue] = useState<Track[]>([])
  const [queueIndex, setQueueIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.72)
  const [showQueue, setShowQueue] = useState(false)
  const [showNowPlayingCard, setShowNowPlayingCard] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [dialog, setDialog] = useState<'playlist' | 'addSongs' | null>(null)
  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null)
  const [toast, setToast] = useState('')
  const audioRef = useRef<HTMLAudioElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const notifyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reduceMotion = useReducedMotion()
  const currentTrack = queue[queueIndex]
  const catalogTracks = useMemo(() => tracks.map((track) => {
    const saved = library.trackMetadata[track.id]
    return saved ? { ...track, duration: saved.duration || track.duration } : track
  }), [library.trackMetadata])
  const catalogById = useMemo(() => new Map(catalogTracks.map((track) => [track.id, track])), [catalogTracks])
  const notify = useCallback((message: string) => {
    setToast(message)
    if (notifyTimer.current) clearTimeout(notifyTimer.current)
    notifyTimer.current = setTimeout(() => setToast(''), 2600)
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 760px)')
    const updateLayout = () => setMobileLayout(mediaQuery.matches)
    updateLayout()
    mediaQuery.addEventListener('change', updateLayout)
    return () => mediaQuery.removeEventListener('change', updateLayout)
  }, [])

  useEffect(() => {
    if (reduceMotion) {
      setIntroStage('done')
      return
    }

    const logoTimer = window.setTimeout(() => setIntroStage('logo'), 700)
    const finishTimer = window.setTimeout(() => setIntroStage('done'), 2050)
    return () => {
      window.clearTimeout(logoTimer)
      window.clearTimeout(finishTimer)
    }
  }, [reduceMotion])

  useEffect(() => {
    if (reduceMotion) return
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true, syncTouch: false })
    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
    }
  }, [reduceMotion])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPage('search')
        setMobileNav(false)
        window.setTimeout(() => searchInputRef.current?.focus(), 0)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(library))
    } catch (error) {
      notify(`Couldn't save your library on this device: ${error instanceof Error ? error.message : 'storage is unavailable'}`)
    }
  }, [library, notify])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    audio.src = currentTrack.audio
    audio.load()
    setCurrentTime(0)
    setDuration(currentTrack.duration)
  }, [currentTrack])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    if (isPlaying) {
      void audio.play().catch((error: unknown) => {
        setIsPlaying(false)
        notify(`Couldn't play ${currentTrack.title}: ${error instanceof Error ? error.message : 'audio is unavailable'}`)
      })
    } else {
      audio.pause()
    }
  }, [currentTrack, isPlaying, notify])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  useEffect(() => () => {
    if (notifyTimer.current) clearTimeout(notifyTimer.current)
  }, [])

  const playTracks = useCallback((list: Track[], track: Track) => {
    if (!list.length) return
    const index = Math.max(0, list.findIndex((item) => item.id === track.id))
    setQueue(list)
    setQueueIndex(index)
    setCurrentTime(0)
    setIsPlaying(true)
    setShowNowPlayingCard(true)
    setLibrary((previous) => ({
      ...previous,
      recent: [track.id, ...previous.recent.filter((id) => id !== track.id)].slice(0, 20),
      trackMetadata: { ...previous.trackMetadata, ...Object.fromEntries(list.map((item) => [item.id, item])) },
    }))
  }, [])

  const togglePlay = useCallback(() => {
    if (!currentTrack) return
    setShowNowPlayingCard(true)
    setIsPlaying((playing) => !playing)
  }, [currentTrack])

  const skip = useCallback((direction: 1 | -1) => {
    if (!queue.length) return
    if (repeat && direction === 1) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0
        void audioRef.current.play().catch((error: unknown) => notify(`Couldn't replay this song: ${error instanceof Error ? error.message : 'audio is unavailable'}`))
      }
      setIsPlaying(true)
      return
    }
    const next = shuffle && direction === 1
      ? Math.floor(Math.random() * queue.length)
      : (queueIndex + direction + queue.length) % queue.length
    setQueueIndex(next)
    setCurrentTime(0)
    setIsPlaying(true)
    setShowNowPlayingCard(true)
    setLibrary((previous) => ({
      ...previous,
      recent: [queue[next].id, ...previous.recent.filter((id) => id !== queue[next].id)].slice(0, 20),
      trackMetadata: { ...previous.trackMetadata, ...Object.fromEntries(queue.map((item) => [item.id, item])) },
    }))
  }, [notify, queue, queueIndex, repeat, shuffle])

  const toggleLike = useCallback((trackId: string) => {
    const liked = library.liked.includes(trackId)
    const track = catalogById.get(trackId)
    setLibrary((previous) => ({
      ...previous,
      liked: liked ? previous.liked.filter((id) => id !== trackId) : [trackId, ...previous.liked],
      trackMetadata: track ? { ...previous.trackMetadata, [trackId]: track } : previous.trackMetadata,
    }))
    notify(liked ? 'Removed from Liked Songs' : 'Added to Liked Songs')
  }, [catalogById, library.liked, notify])

  const createPlaylist = (name: string, description: string, cover: string) => {
    if (editingPlaylist) {
      setLibrary((previous) => ({
        ...previous,
        playlists: previous.playlists.map((item) => item.id === editingPlaylist.id ? { ...item, name, description, cover } : item),
      }))
      notify('Playlist updated')
    } else {
      const playlist: Playlist = { id: `playlist-${Date.now()}`, name, description, cover, trackIds: [] }
      setLibrary((previous) => ({ ...previous, playlists: [playlist, ...previous.playlists] }))
      setSelectedPlaylistId(playlist.id)
      setPage('playlist')
      notify('Your playlist is ready')
    }
    setDialog(null)
    setEditingPlaylist(null)
  }

  const openPlaylistDialog = (playlist?: Playlist) => {
    setEditingPlaylist(playlist ?? null)
    setDialog('playlist')
  }

  const removePlaylist = (playlist: Playlist) => {
    setLibrary((previous) => ({ ...previous, playlists: previous.playlists.filter((item) => item.id !== playlist.id) }))
    setPage('library')
    notify(`“${playlist.name}” deleted`)
  }

  const addTrackToPlaylist = (playlistId: string, trackId: string) => {
    const track = catalogById.get(trackId)
    setLibrary((previous) => ({
      ...previous,
      trackMetadata: track ? { ...previous.trackMetadata, [trackId]: track } : previous.trackMetadata,
      playlists: previous.playlists.map((playlist) => playlist.id === playlistId && !playlist.trackIds.includes(trackId)
        ? { ...playlist, trackIds: [...playlist.trackIds, trackId] }
        : playlist),
    }))
    notify('Added to playlist')
  }

  const removeTrackFromPlaylist = (playlistId: string, trackId: string) => {
    setLibrary((previous) => ({
      ...previous,
      playlists: previous.playlists.map((playlist) => playlist.id === playlistId
        ? { ...playlist, trackIds: playlist.trackIds.filter((id) => id !== trackId) }
        : playlist),
    }))
  }

  const reorderTrack = (playlist: Playlist, index: number, offset: -1 | 1) => {
    const target = index + offset
    if (target < 0 || target >= playlist.trackIds.length) return
    const trackIds = [...playlist.trackIds]
    ;[trackIds[index], trackIds[target]] = [trackIds[target], trackIds[index]]
    setLibrary((previous) => ({
      ...previous,
      playlists: previous.playlists.map((item) => item.id === playlist.id ? { ...item, trackIds } : item),
    }))
  }

  const navigate = (nextPage: Page) => {
    setPage(nextPage)
    setMobileNav(false)
    setShowQueue(false)
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  const openPlaylist = (playlist: Playlist) => {
    setSelectedPlaylistId(playlist.id)
    navigate('playlist')
  }

  const likedTracks = useMemo(() => library.liked.map((id) => catalogById.get(id)).filter((track): track is Track => !!track), [catalogById, library.liked])
  const recentTracks = useMemo(() => library.recent.map((id) => catalogById.get(id)).filter((track): track is Track => !!track), [catalogById, library.recent])
  const playlistTracks = useCallback((playlist: Playlist) => playlist.trackIds.map((id) => catalogById.get(id)).filter((track): track is Track => !!track), [catalogById])
  const resolvedPlaylists = useMemo(() => library.playlists.map((playlist) => ({ ...playlist, tracks: playlistTracks(playlist) })), [library.playlists, playlistTracks])
  const activePlaylist = resolvedPlaylists.find((item) => item.id === selectedPlaylistId)
  const filteredTracks = useMemo(() => {
    const term = query.trim().toLowerCase()
    return catalogTracks.filter((track) => !term || `${track.title} ${track.artist} ${track.album} ${track.category}`.toLowerCase().includes(term))
  }, [catalogTracks, query])
  const exploreTracks = useMemo(() => exploreMood === 'All'
    ? catalogTracks
    : catalogTracks.filter((track) => track.category.toLowerCase() === exploreMood.toLowerCase() || track.category.toLowerCase().includes(exploreMood.toLowerCase())), [catalogTracks, exploreMood])

  const renderPage = (): ReactNode => {
    if (page === 'home') return <HomePage library={{ ...library, playlists: resolvedPlaylists }} recentTracks={recentTracks} catalog={catalogTracks} onPlay={playTracks} onNavigate={navigate} onOpenPlaylist={openPlaylist} onCreatePlaylist={() => openPlaylistDialog()} onLike={toggleLike} onAddTrack={addTrackToPlaylist} onExploreMood={(mood) => { setExploreMood(mood); navigate('explore') }} />
    if (page === 'explore') return <ExplorePage initialMood={exploreMood} items={exploreTracks} catalog={catalogTracks} playlists={library.playlists} onAddTrack={addTrackToPlaylist} onSelectMood={setExploreMood} onPlay={playTracks} onOpenSearch={(term) => { setQuery(term); navigate('search') }} />
    if (page === 'search') return <SearchPage query={query} setQuery={setQuery} results={filteredTracks} onPlay={playTracks} onLike={toggleLike} liked={library.liked} onAddTrack={addTrackToPlaylist} playlists={library.playlists} onOpenPlaylist={openPlaylist} />
    if (page === 'liked') return <LikedPage likedTracks={likedTracks} onPlay={playTracks} onLike={toggleLike} onExplore={() => navigate('explore')} />
    if (page === 'playlist' && activePlaylist) return <PlaylistPage playlist={activePlaylist} onPlay={playTracks} onEdit={() => openPlaylistDialog(activePlaylist)} onDelete={() => { if (window.confirm(`Delete “${activePlaylist.name}”? This can't be undone.`)) removePlaylist(activePlaylist) }} onRemoveTrack={removeTrackFromPlaylist} onReorder={reorderTrack} onBack={() => navigate('library')} onSearch={() => navigate('search')} onAddSongs={() => setDialog('addSongs')} />
    return <LibraryPage playlists={resolvedPlaylists} recentTracks={recentTracks} onCreate={() => openPlaylistDialog()} onOpen={openPlaylist} onPlay={playTracks} />
  }

  return (
    <LayoutGroup id="purplewave-brand">
    <div className="app-shell">
      <AnimatePresence>
        {introStage !== 'done' && <motion.div
          className="intro-overlay"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.75 }}
          aria-hidden="true"
        >
          <IntroSkeleton fading={introStage === 'logo'} />
          {introStage === 'logo' && <motion.div
            className="brand intro-brand"
            layoutId="purplewave-brand-lockup"
            initial={{ opacity: 0, scale: 0.65 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <span className="brand-mark"><AudioLines size={42} strokeWidth={2.2} /></span>
            <span className="brand-word">purple<span>wave</span></span>
          </motion.div>}
        </motion.div>}
      </AnimatePresence>
      <FloatingHearts />
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        {introStage === 'done' && !mobileLayout ? <motion.div
          className="brand"
          layoutId="purplewave-brand-lockup"
          transition={{ layout: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } }}
          role="button"
          tabIndex={0}
          onClick={() => navigate('home')}
          onKeyDown={(event) => event.key === 'Enter' && navigate('home')}
        >
          <span className="brand-mark"><AudioLines size={22} strokeWidth={2.2} /></span>
          <span className="brand-word">purple<span>wave</span></span>
        </motion.div> : <div className={`brand ${introStage === 'done' ? 'mobile-sidebar-brand' : 'brand-placeholder'}`} aria-hidden="true">
          <span className="brand-mark"><AudioLines size={22} strokeWidth={2.2} /></span>
          <span className="brand-word">purple<span>wave</span></span>
        </div>}
        <div className="nav-label">MENU</div>
        <nav className="main-nav" aria-label="Main navigation">
          <NavButton active={page === 'home'} icon={<Home />} label="Home" onClick={() => navigate('home')} />
          <NavButton active={page === 'explore'} icon={<Compass />} label="Explore" onClick={() => navigate('explore')} />
          <NavButton active={page === 'search'} icon={<Search />} label="Search" onClick={() => navigate('search')} />
        </nav>
        <div className="nav-label library-label">YOUR MUSIC</div>
        <nav className="main-nav" aria-label="Your music">
          <NavButton active={page === 'library' || page === 'playlist'} icon={<Library />} label="Your Library" onClick={() => navigate('library')} />
          <NavButton active={page === 'liked'} icon={<Heart />} label="Liked Songs" onClick={() => navigate('liked')} />
        </nav>
        <button className="create-playlist-btn" onClick={() => openPlaylistDialog()}>
          <span className="plus-box"><Plus size={16} /></span><span>Create playlist</span>
        </button>
        <div className="sidebar-playlists">
          <div className="nav-label playlist-heading">PLAYLISTS</div>
          {library.playlists.slice(0, 5).map((playlist) => (
            <button key={playlist.id} className={`playlist-link ${page === 'playlist' && playlist.id === selectedPlaylistId ? 'active' : ''}`} onClick={() => openPlaylist(playlist)}>
              <span className="playlist-link-dot" />{playlist.name}
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <div className="note-icon"><Headphones size={17} /></div>
            <p>A little space<br />for your sound.</p>
            <span>Your Music. Your Mood.</span>
          </div>
          <div className="profile-button">
            <span className="avatar"><UserRound size={17} /></span>
            <span className="profile-copy"><strong>Local listener</strong><small>Saved on this device</small></span>
          </div>
        </div>
      </aside>
      {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20} /></button>
            {mobileLayout && introStage === 'done' && <motion.div
              className="brand mobile-brand"
              layoutId="purplewave-brand-lockup"
              transition={{ layout: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } }}
              role="button"
              tabIndex={0}
              onClick={() => navigate('home')}
              onKeyDown={(event) => event.key === 'Enter' && navigate('home')}
            >
              <span className="brand-mark"><AudioLines size={22} strokeWidth={2.2} /></span>
              <span className="brand-word">purple<span>wave</span></span>
            </motion.div>}
            <div className="history-buttons">
              <button onClick={() => navigate('home')} aria-label="Go to home"><ChevronLeft size={17} /></button>
              <button onClick={() => navigate('explore')} aria-label="Explore"><ChevronRight size={17} /></button>
            </div>
            <div className="topbar-search">
              <Search size={16} />
              <input ref={searchInputRef} aria-label="Search music" placeholder="Search songs, artists, albums..." value={query} onFocus={() => page !== 'search' && navigate('search')} onChange={(event) => { setQuery(event.target.value); if (page !== 'search') navigate('search') }} />
              <kbd>⌘ K</kbd>
            </div>
          </div>
          <div className="topbar-actions">
          </div>
        </header>

        <div className="page-scroll">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={page + (page === 'playlist' ? selectedPlaylistId : '')}
              className="page-content"
              initial={reduceMotion ? false : { opacity: 0, y: 9 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -7 }}
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
          <footer className="site-footer"><span>© 2026 PurpleWave</span><span>Made for the love of listening <Heart size={12} fill="currentColor" /></span></footer>
        </div>
      </main>

      <audio
        ref={audioRef}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          const actualDuration = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0
          setDuration(actualDuration)
          if (currentTrack && actualDuration > 0) setLibrary((previous) => ({
            ...previous,
            trackMetadata: { ...previous.trackMetadata, [currentTrack.id]: { ...currentTrack, duration: actualDuration } },
          }))
        }}
        onEnded={() => repeat ? skip(1) : queueIndex < queue.length - 1 ? skip(1) : setIsPlaying(false)}
        onError={() => { if (isPlaying && currentTrack) { setIsPlaying(false); notify(`Couldn't load ${currentTrack.title}. Check its audio path in src\\data.ts.`) } }}
        preload="metadata"
      />
      {showNowPlayingCard && currentTrack && <NowPlayingCard
        track={currentTrack}
        playlists={library.playlists}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        onClose={() => { setIsPlaying(false); setShowNowPlayingCard(false) }}
        onPlay={togglePlay}
        onSkip={skip}
        onSeek={(value) => { if (audioRef.current) audioRef.current.currentTime = value; setCurrentTime(value) }}
        onVolume={setVolume}
        onAddTrack={addTrackToPlaylist}
      />}
      <Player
        track={currentTrack}
        playlists={library.playlists}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        liked={currentTrack ? library.liked.includes(currentTrack.id) : false}
        shuffle={shuffle}
        repeat={repeat}
        queueOpen={showQueue}
        queue={queue}
        queueIndex={queueIndex}
        onPlay={togglePlay}
        onSkip={skip}
        onSeek={(value) => { if (audioRef.current) audioRef.current.currentTime = value; setCurrentTime(value) }}
        volume={volume}
        onVolume={setVolume}
        onLike={() => currentTrack && toggleLike(currentTrack.id)}
        onShuffle={() => setShuffle((value) => !value)}
        onRepeat={() => setRepeat((value) => !value)}
        onQueue={() => setShowQueue((value) => !value)}
        onAddTrack={addTrackToPlaylist}
        onSelect={(index) => { setQueueIndex(index); setIsPlaying(true); setShowQueue(false); setShowNowPlayingCard(true) }}
      />

      <AnimatePresence>
        {dialog === 'playlist' && <PlaylistDialog key={editingPlaylist?.id ?? 'new'} playlist={editingPlaylist} onClose={() => { setDialog(null); setEditingPlaylist(null) }} onSave={createPlaylist} />}
        {dialog === 'addSongs' && activePlaylist && <AddSongsDialog playlist={activePlaylist} catalog={catalogTracks} onAdd={(trackId) => addTrackToPlaylist(activePlaylist.id, trackId)} onClose={() => setDialog(null)} />}
      </AnimatePresence>
      <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><Check size={16} />{toast}</motion.div>}</AnimatePresence>
    </div>
    </LayoutGroup>
  )
}

function IntroSkeleton({ fading }: { fading: boolean }) {
  return <div className={`intro-skeleton ${fading ? 'intro-skeleton-fading' : ''}`}>
    <aside className="intro-skeleton-sidebar">
      <div className="intro-skeleton-brand"><span className="skeleton-block skeleton-logo" /><span className="skeleton-block skeleton-word" /></div>
      <div className="intro-skeleton-label skeleton-block" />
      <div className="intro-skeleton-nav">{Array.from({ length: 3 }, (_, index) => <span className="skeleton-block" key={index} />)}</div>
      <div className="intro-skeleton-label skeleton-block" />
      <div className="intro-skeleton-nav">{Array.from({ length: 3 }, (_, index) => <span className="skeleton-block" key={index} />)}</div>
    </aside>
    <div className="intro-skeleton-main">
      <div className="intro-skeleton-top"><span className="skeleton-block" /><span className="skeleton-block" /></div>
      <div className="intro-skeleton-hero"><span className="skeleton-block" /><span className="skeleton-block" /><span className="skeleton-block" /></div>
      <div className="intro-skeleton-heading"><span className="skeleton-block" /><span className="skeleton-block" /></div>
      <div className="intro-skeleton-cards">{Array.from({ length: 5 }, (_, index) => <div className="intro-skeleton-card" key={index}><span className="skeleton-block" /><span className="skeleton-block" /><span className="skeleton-block" /></div>)}</div>
    </div>
    <div className="intro-skeleton-player"><span className="skeleton-block" /><span className="skeleton-block" /><span className="skeleton-block" /></div>
  </div>
}

function NavButton({ active, icon, label, onClick }: { active: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return <button className={`nav-button ${active ? 'active' : ''}`} onClick={onClick}><span className="nav-icon">{icon}</span><span>{label}</span>{active && <span className="active-mark" />}</button>
}

function FloatingHearts() {
  return <div className="floating-hearts" aria-hidden="true">
    {Array.from({ length: 18 }, (_, index) => (
      <Heart
        key={index}
        className="floating-heart"
        size={8 + (index % 4)}
        style={{
          left: `${(index * 37 + 11) % 100}%`,
          top: `${(index * 53 + 7) % 96}%`,
          animationDelay: `${-(index * 1.7) % 19}s`,
          animationDuration: `${15 + (index % 5) * 2}s`,
        }}
      />
    ))}
  </div>
}

function SectionHeading({ title, subtitle, action, onAction }: { title: string; subtitle?: string; action?: string; onAction?: () => void }) {
  const reduceMotion = useReducedMotion()
  return <motion.div className="section-heading" initial={reduceMotion ? false : { opacity: 0, y: 7 }} whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, amount: .45 }} transition={{ duration: reduceMotion ? 0 : .35, ease: 'easeOut' }}><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action && <button className="text-action" onClick={onAction}>{action}<ArrowRight size={15} /></button>}</motion.div>
}

function HomePage({ library, recentTracks, catalog, onPlay, onNavigate, onOpenPlaylist, onCreatePlaylist, onLike, onAddTrack, onExploreMood }: {
  library: SavedLibrary; recentTracks: Track[]; catalog: Track[]
  onPlay: (list: Track[], track: Track) => void; onNavigate: (page: Page) => void; onOpenPlaylist: (playlist: Playlist) => void
  onCreatePlaylist: () => void; onLike: (id: string) => void; onAddTrack: (playlistId: string, trackId: string) => void; onExploreMood: (mood: string) => void
}) {
  const featured = library.playlists.slice(0, 4)
  const genZTracks = catalog.filter((track) => track.category === GEN_Z_TRENDING_CATEGORY)
  const loveVibezTracks = catalog.filter((track) => track.category === LOVE_VIBEZ_CATEGORY)
  const otherTracks = catalog.filter((track) => track.category !== GEN_Z_TRENDING_CATEGORY && track.category !== LOVE_VIBEZ_CATEGORY)
  return (
    <>
      <section className="welcome-row">
        <div><p className="eyebrow"><span className="eyebrow-dot" />YOUR DAILY SOUNDTRACK</p><h1>Find your <em>frequency.</em></h1><p className="welcome-copy">Your songs, neatly grouped. Play, search, like, and make playlists from your collection.</p></div>
        <div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="welcome-disc"><div /><span /></div><div className="floating-note note-a"><AudioLines size={20} /></div><div className="floating-note note-b"><Music2 size={16} /></div></div>
      </section>
      {catalog.length > 0 && <section className="section-block"><SectionHeading title="Browse your music" subtitle="Jump straight to a category" action="Explore all" onAction={() => onNavigate('explore')} /><CategoryGrid catalog={catalog} onSelect={onExploreMood} /></section>}
      {genZTracks.length > 0 && <section className="section-block collection-section"><SectionHeading title={GEN_Z_TRENDING_CATEGORY} subtitle={`${genZTracks.length} songs · in your chosen order`} action="Explore all" onAction={() => onExploreMood(GEN_Z_TRENDING_CATEGORY)} /><TrackGrid items={genZTracks} onPlay={onPlay} onLike={onLike} likedIds={library.liked} playlists={library.playlists} onAddTrack={onAddTrack} /></section>}
      {loveVibezTracks.length > 0 && <section className="section-block collection-section"><SectionHeading title={LOVE_VIBEZ_CATEGORY} subtitle={`${loveVibezTracks.length} songs · in your chosen order`} action="Explore all" onAction={() => onExploreMood(LOVE_VIBEZ_CATEGORY)} /><TrackGrid items={loveVibezTracks} onPlay={onPlay} onLike={onLike} likedIds={library.liked} playlists={library.playlists} onAddTrack={onAddTrack} /></section>}
      {featured.length > 0 && <section className="section-block"><SectionHeading title="Made for this moment" subtitle="Your playlists" action="See all" onAction={() => onNavigate('library')} /><div className="library-grid">{featured.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onOpen={() => onOpenPlaylist(playlist)} onPlay={(list, track) => onPlay(list, track)} />)}</div></section>}
      {recentTracks.length > 0 && <section className="section-block"><SectionHeading title="Pick up where you left off" subtitle="Your recent listens" action="View history" onAction={() => onNavigate('library')} /><TrackGrid items={recentTracks.slice(0, 4)} onPlay={onPlay} onLike={onLike} likedIds={library.liked} playlists={library.playlists} onAddTrack={onAddTrack} /></section>}
      {otherTracks.length > 0 && <section className="section-block"><SectionHeading title="More from your collection" subtitle={`${otherTracks.length} other songs`} action="Search" onAction={() => onNavigate('search')} /><TrackGrid items={otherTracks} onPlay={onPlay} onLike={onLike} likedIds={library.liked} playlists={library.playlists} onAddTrack={onAddTrack} /></section>}
      {catalog.length === 0 && <section className="section-block"><SectionHeading title="Your music" subtitle="Songs from your collection" /><div className="inline-empty">Drop audio files in <code>public\music\</code>. Songs appear automatically.</div></section>}
      <section className="bottom-cta"><div className="cta-icon"><ListMusic size={19} /></div><div><strong>Every mood deserves a playlist.</strong><p>Collect the songs you want to come back to.</p></div><button className="primary-button small" onClick={onCreatePlaylist}><Plus size={15} />Create a playlist</button></section>
    </>
  )
}

function TrackGrid({ items, onPlay, onLike, likedIds = [], playlists, onAddTrack }: { items: Track[]; onPlay: (list: Track[], track: Track) => void; onLike?: (id: string) => void; likedIds?: string[]; playlists?: Playlist[]; onAddTrack?: (playlistId: string, trackId: string) => void }) {
  return <div className="track-grid">{items.map((track, index) => <TrackCard key={`${track.id}-${index}`} track={track} list={items} onPlay={onPlay} liked={likedIds.includes(track.id)} onLike={onLike} playlists={playlists} onAddTrack={onAddTrack} />)}</div>
}

function TrackCard({ track, list, onPlay, liked, onLike, playlists, onAddTrack }: { track: Track; list: Track[]; onPlay: (list: Track[], track: Track) => void; liked: boolean; onLike?: (id: string) => void; playlists?: Playlist[]; onAddTrack?: (playlistId: string, trackId: string) => void }) {
  return <article className="track-card"><div className="track-art-wrap"><img src={track.cover || DEFAULT_COVER} alt={`${track.album} cover`} loading="lazy" /><div className="track-cover-actions"><button className="card-play" onClick={() => onPlay(list, track)} aria-label={`Play ${track.title}`}><Play size={17} fill="currentColor" /></button>{onAddTrack && playlists && <PlaylistAction track={track} playlists={playlists} onAddTrack={onAddTrack} />}</div></div><div className="track-card-info"><strong title={track.title}>{track.title}</strong><span>{track.artist} · {track.category}</span><div className="track-card-actions">{onLike && <button className={`heart-inline ${liked ? 'liked' : ''}`} aria-label={liked ? 'Unlike song' : 'Like song'} onClick={() => onLike(track.id)}><Heart size={14} fill={liked ? 'currentColor' : 'none'} /></button>}<a className="download-inline" href={track.audio} download aria-label={`Download ${track.title}`} title={`Download ${track.title}`}><Download size={14} /></a></div></div></article>
}

function CategoryGrid({ catalog, onSelect }: { catalog: Track[]; onSelect: (category: string) => void }) {
  const categories = musicCategories.filter((category) => category !== 'Unsorted' && catalog.some((track) => track.category === category))
  const hasCustomCategory = categories.some((category) => category.startsWith('🎧'))
  return <div className={`category-grid ${hasCustomCategory ? 'custom-category-grid' : ''}`}>{categories.map((category) => {
    const count = catalog.filter((track) => track.category === category).length
    return <button key={category} className={`category-tile ${category.startsWith('🎧') ? 'custom-category-tile' : ''}`} onClick={() => onSelect(category)}><span>{category}</span><small>{count} {count === 1 ? 'song' : 'songs'}</small><ArrowRight size={15} /></button>
  })}</div>
}

function ExplorePage({ initialMood, items, catalog, playlists, onAddTrack, onSelectMood, onPlay, onOpenSearch }: { initialMood: string; items: Track[]; catalog: Track[]; playlists: Playlist[]; onAddTrack: (playlistId: string, trackId: string) => void; onSelectMood: (mood: string) => void; onPlay: (list: Track[], track: Track) => void; onOpenSearch: (term: string) => void }) {
  const term = initialMood
  const categories = ['All', ...musicCategories.filter((category) => catalog.some((track) => track.category === category))]
  return <><PageTitle eyebrow="A WORLD OF SOUND" title="Explore your next favorite." copy="Find a new rhythm, revisit a feeling, or follow a sound somewhere unexpected." />
    <div className="explore-hero"><div><span className="hero-kicker"><Sparkles size={14} />YOUR COLLECTION</span><h2>Somewhere between<br />familiar & <em>brand new.</em></h2><p>Choose a category and put your own soundtrack on.</p><button className="primary-button" onClick={() => onOpenSearch('')}><Search size={15} />Search your songs</button></div><div className="explore-collage"><img className="collage-one" src={moods[0].cover} alt="Music discovery" /><img className="collage-two" src={moods[3].cover} alt="Music at night" /><span className="collage-caption"><AudioLines size={14} />A little of everything</span></div></div>
    <section className="section-block"><div className="filter-heading"><SectionHeading title="Browse your songs" subtitle="Filter by category" /><span className="category-select">{term}<ChevronDown size={15} /></span></div><div className="filter-chips">{categories.map((category) => <button key={category} className={term === category ? 'selected' : ''} onClick={() => onSelectMood(category)}>{category}</button>)}</div>{items.length ? <TrackGrid items={items} onPlay={onPlay} playlists={playlists} onAddTrack={onAddTrack} /> : <div className="inline-empty">No songs here yet. Drop files into <code>public\music\</code>, or create a subfolder named after a category.</div>}</section>
    <section className="explore-search-card"><div><span className="eyebrow">KNOW WHAT YOU'RE LOOKING FOR?</span><h3>It starts with a search.</h3><p>Find tracks, artists, albums and your next all-time favorite.</p></div><button className="primary-button" onClick={() => onOpenSearch('')}><Search size={16} />Search music</button></section>
  </>
}

function PageTitle({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return <div className="page-title"><p className="eyebrow"><span className="eyebrow-dot" />{eyebrow}</p><h1>{title}</h1><p>{copy}</p></div>
}

function SearchPage({ query, setQuery, results, onPlay, onLike, liked, onAddTrack, playlists, onOpenPlaylist }: {
  query: string; setQuery: (value: string) => void; results: Track[]
  onPlay: (list: Track[], track: Track) => void; onLike: (id: string) => void; liked: string[]
  onAddTrack: (playlistId: string, trackId: string) => void; playlists: Playlist[]; onOpenPlaylist: (playlist: Playlist) => void
}) {
  const matchingPlaylists = query.trim() ? playlists.filter((playlist) => `${playlist.name} ${playlist.description}`.toLowerCase().includes(query.trim().toLowerCase())) : []
  const totalResults = results.length + matchingPlaylists.length
  return <><PageTitle eyebrow="FIND YOUR SOUND" title="Search." copy="Songs, artists, albums, playlists — it's all here." />
    <div className="search-page-input"><Search size={20} /><input autoFocus aria-label="Search everything" placeholder="What are you feeling today?" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={17} /></button>}<span>↵</span></div>
    {!query.trim() ? <><div className="search-prompt"><span className="prompt-icon"><Sparkles size={17} /></span><div><strong>Start anywhere.</strong><p>Search your own songs by title, artist, album, or category.</p></div></div>{results.length ? <TrackGrid items={results.slice(0, 4)} onPlay={onPlay} onLike={onLike} likedIds={liked} playlists={playlists} onAddTrack={onAddTrack} /> : <div className="inline-empty">Add audio files to <code>public\music\</code> and they will show up here.</div>}</> :
      <section className="search-results"><div className="section-heading search-result-heading"><div><h2>Top results <span>{totalResults}</span></h2><p>Matching songs, artists, albums and playlists</p></div><span className="results-label">{totalResults} {totalResults === 1 ? 'result' : 'results'}</span></div>
        {totalResults ? <>
          {matchingPlaylists.length > 0 && <div className="search-entity-section"><h3>Playlists</h3><div className="search-entity-grid">{matchingPlaylists.map((playlist) => <button className="search-entity" key={playlist.id} onClick={() => onOpenPlaylist(playlist)}><img src={playlist.cover} alt="" /><span><strong>{playlist.name}</strong><small>Playlist · {playlist.trackIds.length} songs</small></span><ArrowRight size={14} /></button>)}</div></div>}
          {results.length > 0 && <><h3 className="search-song-heading">Songs</h3><div className="result-list">{results.map((track, index) => <TrackRow key={track.id} track={track} list={results} index={index} playing={false} onPlay={onPlay} liked={liked.includes(track.id)} onLike={() => onLike(track.id)} playlists={playlists} onAddTrack={onAddTrack} />)}</div></>}
        </> : <div className="empty-state"><span><Search size={21} /></span><strong>No matches just yet</strong><p>Try a different title, artist or mood.</p></div>}
      </section>}
  </>
}

function TrackRow({ track, list, index, playing, onPlay, liked, onLike, playlists, onAddTrack, onRemove }: {
  track: Track; list: Track[]; index: number; playing: boolean; onPlay: (list: Track[], track: Track) => void; liked: boolean
  onLike?: () => void; playlists?: Playlist[]; onAddTrack?: (playlistId: string, trackId: string) => void; onRemove?: () => void
}) {
  return <div className={`track-row ${playing ? 'row-playing' : ''}`} onDoubleClick={() => onPlay(list, track)}>
    <button className="row-play" onClick={() => onPlay(list, track)} aria-label={`Play ${track.title}`}>{playing ? <AudioLines size={16} /> : <><span className="row-number">{String(index + 1).padStart(2, '0')}</span><Play className="row-play-icon" size={15} fill="currentColor" /></>}</button>
    <img className="row-cover" src={track.cover || DEFAULT_COVER} alt="" loading="lazy" />
    <div className="row-main"><strong>{track.title}</strong><span>{track.artist} · {track.category}</span></div>
    <span className="row-album">{track.album}</span>
    <span className="row-duration">{formatTime(track.duration)}</span>
    <div className="row-actions"><a className="row-action download-action" href={track.audio} download aria-label={`Download ${track.title}`} title={`Download ${track.title}`}><Download size={15} /></a>{onLike && <button className={`row-action ${liked ? 'liked' : ''}`} onClick={onLike} aria-label={liked ? 'Unlike song' : 'Like song'}><Heart size={16} fill={liked ? 'currentColor' : 'none'} /></button>}
      {playlists && onAddTrack && <PlaylistAction track={track} playlists={playlists} onAddTrack={onAddTrack} />}
      {onRemove && <button className="row-action remove-action" onClick={onRemove} aria-label="Remove track"><X size={16} /></button>}
    </div>
  </div>
}

function PlaylistAction({ track, playlists, onAddTrack }: { track: Track; playlists: Playlist[]; onAddTrack: (playlistId: string, trackId: string) => void }) {
  const [menu, setMenu] = useState(false)
  const [menuPosition, setMenuPosition] = useState({ left: 12, top: 12 })
  const wrapperRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const closeMenu = (event: MouseEvent) => {
      const target = event.target as Node
      if (!wrapperRef.current?.contains(target) && !menuRef.current?.contains(target)) setMenu(false)
    }
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(false)
    }
    document.addEventListener('mousedown', closeMenu)
    window.addEventListener('keydown', closeWithEscape)
    return () => {
      document.removeEventListener('mousedown', closeMenu)
      window.removeEventListener('keydown', closeWithEscape)
    }
  }, [menu])

  const toggleMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const menuWidth = 190
    const menuHeight = Math.min(290, 48 + playlists.length * 34)
    const below = rect.bottom + 8
    setMenuPosition({
      left: Math.max(10, Math.min(window.innerWidth - menuWidth - 10, rect.left - 78)),
      top: below + menuHeight <= window.innerHeight - 10 ? below : Math.max(10, rect.top - menuHeight - 8),
    })
    setMenu((value) => !value)
  }

  return <div className="row-menu-wrap" ref={wrapperRef}>
    <button className="row-action add-playlist-action" onClick={toggleMenu} aria-label={`Add ${track.title} to playlist`} title="Add to playlist" aria-expanded={menu}><Plus size={15} /></button>
    {menu && createPortal(
      <div ref={menuRef} className="row-dropdown playlist-dropdown-portal" role="menu" style={{ left: menuPosition.left, top: menuPosition.top }}>
        <b>Add to playlist</b>
        {playlists.length ? playlists.map((playlist) => {
          const alreadyAdded = playlist.trackIds.includes(track.id)
          return <button key={playlist.id} type="button" role="menuitem" className={alreadyAdded ? 'playlist-menu-added' : ''} onClick={() => {
            if (!alreadyAdded) onAddTrack(playlist.id, track.id)
            setMenu(false)
          }}><ListMusic size={13} /><span>{playlist.name}</span>{alreadyAdded ? <Check size={13} /> : <Plus size={13} />}</button>
        }) : <span className="row-dropdown-empty">Create a playlist first from the sidebar.</span>}
      </div>,
      document.body,
    )}
  </div>
}

function LibraryPage({ playlists, recentTracks, onCreate, onOpen, onPlay }: { playlists: Playlist[]; recentTracks: Track[]; onCreate: () => void; onOpen: (playlist: Playlist) => void; onPlay: (list: Track[], track: Track) => void }) {
  return <><PageTitle eyebrow="YOUR LITTLE CORNER" title="Your library." copy="Everything you love, all in one place." />
    <div className="library-toolbar"><div className="filter-chips"><button className="selected">Playlists</button><button onClick={() => document.getElementById('recent-list')?.scrollIntoView({ behavior: 'smooth' })}>Recently played</button></div><button className="primary-button small" onClick={onCreate}><Plus size={15} />New playlist</button></div>
    {playlists.length ? <div className="library-grid">{playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onOpen={() => onOpen(playlist)} onPlay={onPlay} />)}</div> : <EmptyState title="A fresh start." copy="Create your first playlist and make it yours." action="Create playlist" onAction={onCreate} />}
    <div id="recent-list" className="section-block library-recent"><SectionHeading title="Recently played" subtitle="A few songs you've spent time with" />{recentTracks.length ? <div className="result-list">{recentTracks.map((track, index) => <TrackRow key={track.id} track={track} list={recentTracks} index={index} playing={false} onPlay={onPlay} liked={false} />)}</div> : <div className="inline-empty"><Clock3 size={17} />Your listening history will find a home here.</div>}</div>
  </>
}

function PlaylistCard({ playlist, onOpen, onPlay }: { playlist: Playlist; onOpen: () => void; onPlay: (list: Track[], track: Track) => void }) {
  const playlistTracks = playlist.tracks ?? []
  return <article className="library-card"><button className="library-card-image" onClick={onOpen}><img src={playlist.cover || DEFAULT_COVER} alt="" loading="lazy" /><span className="library-card-play" onClick={(event) => { event.stopPropagation(); if (playlistTracks[0]) onPlay(playlistTracks, playlistTracks[0]) }}><Play size={17} fill="currentColor" /></span></button><button className="library-card-text" onClick={onOpen}><strong>{playlist.name}</strong><span>{playlistTracks.length} tracks · Playlist</span></button></article>
}

function LikedPage({ likedTracks, onPlay, onLike, onExplore }: { likedTracks: Track[]; onPlay: (list: Track[], track: Track) => void; onLike: (id: string) => void; onExplore: () => void }) {
  return <><div className="liked-hero"><div className="liked-art"><Heart size={31} fill="currentColor" /></div><div><p className="eyebrow">YOUR COLLECTION</p><span>Playlist</span><h1>Liked Songs</h1><p>{likedTracks.length} songs you want to keep close</p></div></div>
    {likedTracks.length ? <><button className="primary-button play-liked" onClick={() => onPlay(likedTracks, likedTracks[0])}><Play size={16} fill="currentColor" />Play all</button><div className="result-list liked-list">{likedTracks.map((track, index) => <TrackRow key={track.id} track={track} list={likedTracks} index={index} playing={false} onPlay={onPlay} liked onLike={() => onLike(track.id)} />)}</div></> : <EmptyState title="Save what speaks to you." copy="Tap the heart on any song to keep it close." action="Explore music" onAction={onExplore} />}
  </>
}

function PlaylistPage({ playlist, onPlay, onEdit, onDelete, onRemoveTrack, onReorder, onBack, onSearch, onAddSongs }: {
  playlist: Playlist; onPlay: (list: Track[], track: Track) => void; onEdit: () => void; onDelete: () => void
  onRemoveTrack: (playlistId: string, trackId: string) => void; onReorder: (playlist: Playlist, index: number, offset: -1 | 1) => void
  onBack: () => void; onSearch: () => void; onAddSongs: () => void
}) {
  const playlistTracks = playlist.tracks ?? []
  return <><button className="back-link" onClick={onBack}><ArrowLeft size={15} />Your Library</button>
    <div className="playlist-hero"><img src={playlist.cover} alt={`${playlist.name} cover`} /><div className="playlist-hero-copy"><p className="eyebrow">YOUR PLAYLIST</p><h1>{playlist.name}</h1><p>{playlist.description || 'A collection of songs made by you.'}</p><span>{playlistTracks.length} songs · Your collection</span></div><div className="playlist-hero-actions"><button className="icon-btn" onClick={onEdit} aria-label="Edit playlist"><Pencil size={17} /></button><button className="icon-btn" onClick={onDelete} aria-label="Delete playlist"><Trash2 size={17} /></button></div></div>
    <div className="playlist-tools"><button className="primary-button" disabled={!playlistTracks.length} onClick={() => playlistTracks[0] && onPlay(playlistTracks, playlistTracks[0])}><Play size={16} fill="currentColor" />Play playlist</button><button className="secondary-button add-songs-to-playlist" onClick={onAddSongs}><Plus size={15} />Add songs</button><span className="playlist-hint"><Sparkles size={14} />A soundtrack, arranged by you</span></div>
    {playlistTracks.length ? <div className="result-list">{playlistTracks.map((track, index) => <div className="playlist-track-wrap" key={`${playlist.id}-${track.id}`}><TrackRow track={track} list={playlistTracks} index={index} playing={false} onPlay={onPlay} liked={false} onRemove={() => onRemoveTrack(playlist.id, track.id)} /><div className="reorder-actions"><button onClick={() => onReorder(playlist, index, -1)} disabled={index === 0} aria-label="Move track up"><MoveUp size={14} /></button><button onClick={() => onReorder(playlist, index, 1)} disabled={index === playlistTracks.length - 1} aria-label="Move track down"><MoveDown size={14} /></button></div></div>)}</div> : <EmptyState title="This playlist is waiting for a first song." copy="Search for a track and add it here." action="Find music" onAction={onSearch} />}
  </>
}

function EmptyState({ title, copy, action, onAction }: { title: string; copy: string; action: string; onAction: () => void }) {
  return <div className="empty-state"><span><Disc3 size={21} /></span><strong>{title}</strong><p>{copy}</p><button className="text-action" onClick={onAction}>{action}<ArrowRight size={15} /></button></div>
}

function NowPlayingCard({ track, playlists, isPlaying, currentTime, duration, volume, onClose, onPlay, onSkip, onSeek, onVolume, onAddTrack }: {
  track: Track; playlists: Playlist[]; isPlaying: boolean; currentTime: number; duration: number; volume: number; onClose: () => void
  onPlay: () => void; onSkip: (direction: 1 | -1) => void; onSeek: (value: number) => void; onVolume: (value: number) => void
  onAddTrack: (playlistId: string, trackId: string) => void
}) {
  const progress = duration ? Math.min(100, (currentTime / duration) * 100) : 0
  const reduceMotion = useReducedMotion()
  return <AnimatePresence>
    <motion.aside className="now-playing-card" aria-label="Now playing" initial={reduceMotion ? false : { opacity: 0, y: 12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: .98 }} transition={{ duration: reduceMotion ? 0 : .2 }}>
      <div className="now-card-heading"><span><AudioLines size={13} />NOW PLAYING</span><MusicCat isPlaying={isPlaying} /><div className="now-card-actions">
        <PlaylistAction track={track} playlists={playlists} onAddTrack={onAddTrack} />
        <a className="now-card-download" href={track.audio} download aria-label={`Download ${track.title}`} title={`Download ${track.title}`}><Download size={14} /></a>
        <button className="now-card-close" onClick={onClose} aria-label="Close now playing card"><X size={15} /></button>
      </div></div>
      <div className="now-card-track">
        <div className={`now-card-vinyl vinyl-record ${isPlaying ? 'is-spinning' : ''}`}>
          <span className="vinyl-grooves" aria-hidden="true" />
          <img className="vinyl-label" src={track.cover || DEFAULT_COVER} alt="" />
          <span className="vinyl-spindle" aria-hidden="true" />
        </div>
        <div className="now-card-info"><strong title={track.title}>{track.title}</strong><span>{track.artist}</span><small>{track.album} · {track.category}</small></div>
        <button className="now-card-play" onClick={onPlay} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
      </div>
      <div className="now-card-progress"><span>{formatTime(currentTime)}</span><input aria-label="Seek now playing track" type="range" min="0" max={Math.max(duration, 1)} step="0.1" value={Math.min(currentTime, duration || 0)} style={{ '--progress': `${progress}%` } as CSSProperties} onChange={(event) => onSeek(Number(event.target.value))} /><span>{formatTime(duration)}</span></div>
      <div className="now-card-controls"><button onClick={() => onSkip(-1)} aria-label="Previous track"><SkipBack size={14} fill="currentColor" /></button><button onClick={onPlay} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button><button onClick={() => onSkip(1)} aria-label="Next track"><SkipForward size={14} fill="currentColor" /></button></div>
      <div className="now-card-volume"><Volume2 size={13} /><span>Volume</span><input aria-label="Now playing volume" aria-valuetext={`${Math.round(volume * 100)}%`} type="range" min="0" max="1" step="0.01" value={volume} style={{ '--progress': `${volume * 100}%` } as CSSProperties} onChange={(event) => onVolume(Number(event.target.value))} /><small>{Math.round(volume * 100)}%</small></div>
    </motion.aside>
  </AnimatePresence>
}

function MusicCat({ isPlaying }: { isPlaying: boolean }) {
  return <svg className={`music-cat ${isPlaying ? 'is-dancing' : ''}`} viewBox="0 0 64 64" role="img" aria-label="Purple music cat">
    <path className="cat-tail" d="M43 48c9 0 12-6 10-12-1-3-4-4-6-2" />
    <ellipse className="cat-body" cx="32" cy="43" rx="13" ry="15" />
    <path className="cat-head" d="M17 27 19 10l12 9c2-.4 4-.4 6 0l11-9 1 17c0 10-7 16-16 16S17 37 17 27Z" />
    <path className="cat-ear-inner" d="m22 15 7 6-8 2Zm20 0-7 6 8 2Z" />
    <ellipse className="cat-eye" cx="26" cy="29" rx="1.5" ry="2.2" />
    <ellipse className="cat-eye" cx="38" cy="29" rx="1.5" ry="2.2" />
    <path className="cat-face" d="m30 34 2 2 2-2m-2 2v2m0 0c-2 2-4 2-5 0m5 0c2 2 4 2 5 0" />
    <circle className="cat-cheek" cx="22" cy="34" r="2" />
    <circle className="cat-cheek" cx="42" cy="34" r="2" />
    <path className="cat-paw" d="M24 52v3m8-3v3m8-3v3" />
    <path className="cat-sparkle" d="M9 29v5m-2.5-2.5h5m41 8v4m-2-2h4" />
  </svg>
}

function Player({ track, playlists, isPlaying, currentTime, duration, volume, liked, shuffle, repeat, queueOpen, queue, queueIndex, onPlay, onSkip, onSeek, onVolume, onLike, onShuffle, onRepeat, onQueue, onAddTrack, onSelect }: {
  track?: Track; playlists: Playlist[]; isPlaying: boolean; currentTime: number; duration: number; volume: number; liked: boolean; shuffle: boolean; repeat: boolean; queueOpen: boolean; queue: Track[]; queueIndex: number
  onPlay: () => void; onSkip: (direction: 1 | -1) => void; onSeek: (value: number) => void; onVolume: (value: number) => void; onLike: () => void; onShuffle: () => void; onRepeat: () => void; onQueue: () => void; onAddTrack: (playlistId: string, trackId: string) => void; onSelect: (index: number) => void
}) {
  const progress = duration ? Math.min(100, (currentTime / duration) * 100) : 0
  return <div className="player-dock">
    {queueOpen && <div className="queue-popover"><div className="queue-header"><div><strong>Up next</strong><span>{queue.length} songs in your queue</span></div><button className="icon-btn" onClick={onQueue} aria-label="Close queue"><X size={16} /></button></div>{queue.length ? queue.map((item, index) => <button key={`${item.id}-${index}`} className={`queue-item ${index === queueIndex ? 'queue-current' : ''}`} onClick={() => onSelect(index)}><img src={item.cover || DEFAULT_COVER} alt="" /><span><strong>{item.title}</strong><small>{item.artist}</small></span>{index === queueIndex && isPlaying ? <AudioLines size={15} /> : <Play size={13} />}</button>) : <div className="queue-empty">Play a song and your queue will appear here.</div>}</div>}
    <div className="player-inner">
      <div className="now-playing">{track ? <><div className={`now-cover vinyl-record ${isPlaying ? 'is-spinning' : ''}`}><span className="vinyl-grooves" aria-hidden="true" /><img className="vinyl-label" src={track.cover || DEFAULT_COVER} alt={`${track.album} cover`} /><span className="vinyl-spindle" aria-hidden="true" /></div><div className="now-meta"><strong>{track.title}</strong><span>{track.artist}</span></div><button className={`player-like ${liked ? 'liked' : ''}`} onClick={onLike} aria-label={liked ? 'Unlike song' : 'Like song'}><Heart size={16} fill={liked ? 'currentColor' : 'none'} /></button></> : <><div className="now-cover vinyl-record"><span className="vinyl-grooves" aria-hidden="true" /><span className="vinyl-spindle" aria-hidden="true" /><Music2 className="vinyl-placeholder-icon" size={15} /></div><div className="now-meta"><strong>Choose your first song</strong><span>Find a new favorite</span></div></>}</div>
      <div className="player-center"><div className="player-controls"><button className={`subtle-control ${shuffle ? 'control-active' : ''}`} onClick={onShuffle} aria-label="Toggle shuffle"><Shuffle size={16} /></button><button className="main-control" onClick={() => onSkip(-1)} aria-label="Previous track" disabled={!track}><SkipBack size={17} fill="currentColor" /></button><button className="play-control" onClick={onPlay} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><button className="main-control" onClick={() => onSkip(1)} aria-label="Next track" disabled={!track}><SkipForward size={17} fill="currentColor" /></button><button className={`subtle-control repeat-control ${repeat ? 'control-active' : ''}`} onClick={onRepeat} aria-label="Toggle repeat"><Repeat size={16} /></button></div>
        <div className="progress-row"><span>{formatTime(currentTime)}</span><input aria-label="Seek track" type="range" min="0" max={Math.max(duration, 1)} step="0.1" value={Math.min(currentTime, duration || 0)} style={{ '--progress': `${progress}%` } as CSSProperties} onChange={(event) => onSeek(Number(event.target.value))} /><span>{formatTime(duration)}</span></div>
      </div>
      <div className="player-extras">{track && <>
        <PlaylistAction track={track} playlists={playlists} onAddTrack={onAddTrack} />
        <a className="extra-control player-download" href={track.audio} download aria-label={`Download ${track.title}`} title={`Download ${track.title}`}><Download size={16} /></a>
      </>}<button className={`extra-control ${queueOpen ? 'control-active' : ''}`} onClick={onQueue} aria-label="Open queue"><ListMusic size={17} /></button><div className="volume-control"><Volume2 size={17} /><input aria-label="Volume" aria-valuetext={`${Math.round(volume * 100)}%`} title={`Volume ${Math.round(volume * 100)}%`} type="range" min="0" max="1" step="0.01" value={volume} style={{ '--progress': `${volume * 100}%` } as CSSProperties} onChange={(event) => onVolume(Number(event.target.value))} /></div></div>
    </div>
  </div>
}

function PlaylistDialog({ playlist, onClose, onSave }: { playlist: Playlist | null; onClose: () => void; onSave: (name: string, description: string, cover: string) => void }) {
  const [name, setName] = useState(playlist?.name ?? '')
  const [description, setDescription] = useState(playlist?.description ?? '')
  const covers = [DEFAULT_COVER, ...new Set(moods.map((mood) => mood.cover))]
  const [cover, setCover] = useState(playlist?.cover ?? DEFAULT_COVER)
  return <Modal label={playlist ? 'Edit playlist' : 'Create a playlist'} onClose={onClose}><div className="dialog-heading"><div><span className="dialog-eyebrow">{playlist ? 'MAKE IT YOURS' : 'START SOMETHING NEW'}</span><h2>{playlist ? 'Edit playlist' : 'Create a playlist'}</h2></div><button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>
    <form onSubmit={(event) => { event.preventDefault(); if (name.trim()) onSave(name.trim(), description.trim(), cover) }} className="playlist-form">
      <label>Playlist name<input autoFocus maxLength={50} required placeholder="Give it a name" value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Description <span className="optional">OPTIONAL</span><textarea maxLength={160} rows={3} placeholder="What does this playlist feel like?" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <div className="cover-picker"><span>Pick a cover</span><div>{covers.slice(0, 8).map((url) => <button type="button" key={url} className={cover === url ? 'cover-selected' : ''} onClick={() => setCover(url)}><img src={url} alt="" />{cover === url && <span><Check size={15} /></span>}</button>)}</div></div>
      <div className="dialog-footer"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={!name.trim()}>{playlist ? 'Save changes' : 'Create playlist'}</button></div>
    </form>
  </Modal>
}

function AddSongsDialog({ playlist, catalog, onAdd, onClose }: {
  playlist: Playlist
  catalog: Track[]
  onAdd: (trackId: string) => void
  onClose: () => void
}) {
  const [term, setTerm] = useState('')
  const results = useMemo(() => {
    const search = term.trim().toLowerCase()
    return search
      ? catalog.filter((track) => `${track.title} ${track.artist} ${track.album} ${track.category}`.toLowerCase().includes(search))
      : catalog
  }, [catalog, term])

  return <Modal label={`Add songs to ${playlist.name}`} onClose={onClose}>
    <div className="dialog-heading">
      <div><span className="dialog-eyebrow">YOUR PLAYLIST</span><h2>Add songs</h2></div>
      <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
    </div>
    <div className="song-picker-search"><Search size={15} /><input autoFocus value={term} onChange={(event) => setTerm(event.target.value)} placeholder={`Search songs for ${playlist.name}`} aria-label="Search songs to add" /></div>
    <div className="song-picker-list">
      {results.map((track) => {
        const alreadyAdded = playlist.trackIds.includes(track.id)
        return <div className="song-picker-row" key={track.id}>
          <img src={track.cover || DEFAULT_COVER} alt="" />
          <span><strong>{track.title}</strong><small>{track.artist} · {track.category}</small></span>
          <button type="button" className={alreadyAdded ? 'song-picker-added' : ''} disabled={alreadyAdded} onClick={() => onAdd(track.id)} aria-label={alreadyAdded ? `${track.title} is already in playlist` : `Add ${track.title} to ${playlist.name}`}>
            {alreadyAdded ? <Check size={14} /> : <Plus size={14} />}
            {alreadyAdded ? 'Added' : 'Add'}
          </button>
        </div>
      })}
      {!results.length && <div className="row-dropdown-empty">No songs match your search.</div>}
    </div>
  </Modal>
}

function Modal({ children, onClose, label, className = '' }: { children: ReactNode; onClose: () => void; label: string; className?: string }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <motion.div className={`modal-card ${className}`} role="dialog" aria-modal="true" aria-label={label} initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.99 }} transition={{ duration: 0.2 }}>{children}</motion.div>
  </motion.div>
}

export default App
