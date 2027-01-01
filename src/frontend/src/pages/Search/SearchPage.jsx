import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, SearchX } from '../../components/icons/index.jsx'
import PlaylistCard from '../../components/playlist/PlaylistCard.jsx'
import { AlbumCard, ArtistCard } from '../../components/playlist/MediaCards.jsx'
import SongRow from '../../components/song/SongRow.jsx'
import { EmptyState, LoginRequired, PageHeader, SectionHeading } from '../../components/common/ui.jsx'
import ExpandableChipList from '../../components/common/ExpandableChipList.jsx'
import { fromApiPlaylist, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { getQueryParam, navigate, useLocation } from '../../utils/navigation.jsx'
import { addSearchHistory, clearSearchHistory, getSearchHistory, removeSearchHistory } from '../../utils/searchHistory.js'
import useMetadataSearch from './useMetadataSearch.js'
import useLyricsSearch, { validateLyricsQuery } from './useLyricsSearch.js'
import useSemanticSearch from '../../hooks/useSemanticSearch.js'
import { validateSemanticQuery } from '../../utils/semanticQuery.js'
import { playlistApi } from '../../services/playlistApi.js'

const tabs = [{ id: 'all', label: 'All' }, { id: 'tracks', label: 'Tracks', icon: 'music' }, { id: 'artists', label: 'Artists', icon: 'artist' }, { id: 'albums', label: 'Albums', icon: 'album' }, { id: 'playlists', label: 'Playlists', icon: 'playlist' }, { id: 'lyrics', label: 'AI Lyrics', icon: 'lyrics' }]
const grid = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

export default function SearchPage() {
  const store = useStore(); const player = usePlayer(); const { search } = useLocation()
  const query = getQueryParam(search, 'q'); const tab = getQueryParam(search, 'type') || 'all'; const semanticMode = getQueryParam(search, 'mode') === 'semantic'
  const [draft, setDraft] = useState(query)
  const [history, setHistory] = useState(getSearchHistory)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [queryError, setQueryError] = useState('')
  const queryField = useRef(null)
  const [constraints, setConstraints] = useState({ genre: getQueryParam(search, 'genre'), release_year: getQueryParam(search, 'release_year'), sort: getQueryParam(search, 'sort') || 'relevance' })
  useEffect(() => setDraft(query), [query]) // a new tab keeps what is typed but not sent yet
  useEffect(() => setQueryError(''), [query, tab, semanticMode])
  useEffect(() => setConstraints({ genre: getQueryParam(search, 'genre'), release_year: getQueryParam(search, 'release_year'), sort: getQueryParam(search, 'sort') || 'relevance' }), [search])
  const effectiveType = tab === 'lyrics' ? 'all' : tab
  const visibleFilters = ['all', 'tracks', 'albums'].includes(tab)
  const allowPlaySort = tab === 'all' || tab === 'tracks'
  const searchConstraints = useMemo(() => {
    const unsupportedSort = (constraints.sort === 'plays' && !allowPlaySort) || (constraints.sort === 'newest' && !visibleFilters)
    return {
      ...(visibleFilters ? { genre: constraints.genre, release_year: constraints.release_year } : {}),
      sort: unsupportedSort ? 'relevance' : constraints.sort,
    }
  }, [constraints, visibleFilters, allowPlaySort])
  const metadataState = useMetadataSearch(semanticMode || tab === 'lyrics' ? '' : query, effectiveType, searchConstraints)
  const lyricsState = useLyricsSearch(!semanticMode && tab === 'lyrics' ? query : '')
  // After a page load the session comes back a moment later. A request before that would be refused as a guest's.
  const semanticState = useSemanticSearch(query, semanticMode && !store.sessionRestoring)
  const setParam = (next) => { const params = new URLSearchParams(search); if (Object.prototype.hasOwnProperty.call(next, 'type') && !Object.prototype.hasOwnProperty.call(next, 'mode')) params.delete('mode'); Object.entries(next).forEach(([key, value]) => value ? params.set(key, value) : params.delete(key)); navigate(`/search?${params.toString()}`, { replace: true }) }
  const runSearch = (value) => {
    setSuggestionsOpen(false)
    setQueryError('')
    setDraft(value)
    setHistory(addSearchHistory(value))
    setParam({ q: value, mode: semanticMode ? 'semantic' : '' })
  }
  const submit = (event) => {
    event.preventDefault()
    setSuggestionsOpen(false)
    const value = draft.trim()
    if (!semanticMode && tab !== 'lyrics') {
      if (value.length > 100) { setQueryError('Search query must be 100 characters or fewer.'); return }
      setQueryError('')
      if (value.length >= 2) runSearch(value)
      return
    }
    const { error } = semanticMode ? validateSemanticQuery(value) : validateLyricsQuery(value)
    setQueryError(error ?? '')
    if (!error) runSearch(value)
  }
  const playAlbum = (album) => {
    const tracks = store.publicTracks.filter((track) => track.albumId === album.id)
    tracks.sort((a, b) => (a.trackNumber ?? Number.MAX_SAFE_INTEGER) - (b.trackNumber ?? Number.MAX_SAFE_INTEGER))
    player.playAlbum(tracks)
  }
  const playPlaylist = async (playlist) => {
    try {
      const detail = await playlistApi.get(playlist.id, { cache: 'no-store' })
      player.playPlaylist(fromApiPlaylist(detail))
    } catch {
      store.toast('Không tải được playlist. Vui lòng thử lại.', 'error')
    }
  }
  const show = (id) => tab === 'all' || tab === id
  const total = Object.values(metadataState.results).reduce((sum, items) => sum + items.length, 0)
  const tracks = useMemo(() => metadataState.results.tracks.map((item) => ({ ...item, duration: item.duration_seconds, playCount: item.play_count, artistId: item.artist_id, albumId: item.album_id, coverArt: item.cover_url })), [metadataState.results.tracks])
  return <div className="pb-12"><PageHeader eyebrow="Search" title={query ? `Results for “${query}”` : 'Search'} description={semanticMode ? 'Discover songs by mood, emotion, or context.' : tab === 'lyrics' ? 'Find songs from remembered lyric fragments.' : 'Search public tracks, artists, albums, and playlists.'} /><div className="px-5 sm:px-8">
    <form onSubmit={submit} className="flex flex-wrap gap-2"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSuggestionsOpen(false) }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !suggestionsOpen) return
        event.preventDefault()
        queryField.current?.focus()
        setSuggestionsOpen(false)
      }}>
      <input ref={queryField} type="search" value={draft} onChange={(event) => { setDraft(event.target.value); setQueryError(''); setSuggestionsOpen(true) }} onFocus={() => setSuggestionsOpen(true)} placeholder={semanticMode ? 'Describe a mood or context' : tab === 'lyrics' ? 'Search lyrics (at least 3 words)' : 'Search metadata'} aria-label="Search query" className="aura-focus h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-base text-white outline-none focus:border-sky-300/40" />
      <button type="submit" className="rounded-xl bg-sky-200 px-4 text-xs font-bold text-slate-950">Search</button>
      {suggestionsOpen && history.length > 0 && <div role="group" aria-label="Search history" className="basis-full rounded-xl border border-white/10 bg-zinc-900 p-2">
        {history.map((item) => <div key={item} className="flex items-center gap-2 px-2 py-1">
          <button type="button" className="min-w-0 flex-1 truncate text-left text-sm text-white" onClick={() => { queryField.current?.focus(); runSearch(item) }}>{item}</button>
          <button type="button" className="text-xs text-zinc-400" aria-label={`Remove ${item} from history`} onClick={() => { queryField.current?.focus(); setHistory(removeSearchHistory(item)) }}>Remove</button>
        </div>)}
        <button type="button" className="mt-1 w-full border-t border-white/10 pt-2 text-xs text-zinc-400" onClick={() => { queryField.current?.focus(); setHistory(clearSearchHistory()) }}>Clear all</button>
      </div>}
    </form>
    {queryError && <p role="alert" className="mt-2 text-sm text-amber-200">{queryError}</p>}
    {!query ? <div className="mt-8"><EmptyState icon={SearchX} title={semanticMode ? 'Describe a mood or context' : tab === 'lyrics' ? 'Enter at least 3 words' : 'Enter at least 2 characters'} description={semanticMode ? 'Try a natural-language description such as music for a rainy night.' : tab === 'lyrics' ? 'Search the catalog by a remembered lyric fragment.' : 'Search the public catalog by metadata.'} /></div> : <>
      <div className="mt-4 space-y-3">
        <ExpandableChipList items={tabs} label="Loại kết quả tìm kiếm" optionRole="tab" selected={tab}
          onSelect={id => setParam({ type: id === 'all' ? '' : id })} />
        {visibleFilters && <div className="flex flex-wrap gap-2" role="group" aria-label="Bộ lọc tìm kiếm">
          <input aria-label="Genre filter" value={constraints.genre} onChange={(event) => setParam({ genre: event.target.value })} placeholder="Genre" className="aura-focus h-11 w-24 rounded-lg border border-white/10 bg-zinc-900 px-2 text-xs text-white" />
          <input aria-label="Release year filter" value={constraints.release_year} onChange={(event) => setParam({ release_year: event.target.value })} placeholder="Year" className="aura-focus h-11 w-20 rounded-lg border border-white/10 bg-zinc-900 px-2 text-xs text-white" />
          <select aria-label="Sort results" value={searchConstraints.sort} onChange={(event) => setParam({ sort: event.target.value })} className="aura-focus h-11 max-w-full rounded-lg border border-white/10 bg-zinc-900 px-2 text-xs text-white">
            <option value="relevance">Relevance</option>{allowPlaySort && <option value="plays">Most played</option>}<option value="newest">Newest</option><option value="title">Title</option>
          </select>
        </div>}
      </div>
      {semanticMode ? <SemanticResults state={store.sessionRestoring && !semanticState.validationError ? { ...semanticState, loading: true } : semanticState} onPlay={(track, options) => player.playTrack(track, semanticState.results, null, options)} /> : tab === 'lyrics' ? <LyricsResults state={lyricsState} onPlay={(track, options) => player.playTrack(track, lyricsState.results, null, options)} /> : metadataState.loading && total === 0 ? <p role="status" className="mt-8 text-sm text-zinc-400">Loading results…</p> : metadataState.error ? <ErrorState error={metadataState.error} retry={metadataState.retry} /> : total === 0 ? <div className="mt-8"><EmptyState icon={SearchX} title={`No results for “${query}”`} description="Try another title, artist, album, or playlist." /></div> : <>
        {show('tracks') && tracks.length > 0 && <section className="mt-8"><SectionHeading title="Tracks" /><div className="mt-3 rounded-xl bg-white/[0.025] p-1 sm:p-2">{tracks.map((track, index) => <SongRow key={track.id} track={track} index={index} showPlays disabled={store.findTrack(track.id)?.isPlayable === false} onPlay={(item, options) => player.playTrack(item, tracks, null, options)} />)}</div></section>}
        {show('artists') && metadataState.results.artists.length > 0 && <section className="mt-8"><SectionHeading title="Artists" /><div data-cinematic-stagger className={grid}>{metadataState.results.artists.map((artist) => <ArtistCard key={artist.id} artist={{ ...artist, imageUrl: artist.avatar_url }} />)}</div></section>}
        {show('albums') && metadataState.results.albums.length > 0 && <section className="mt-8"><SectionHeading title="Albums" /><div data-cinematic-stagger className={grid}>{metadataState.results.albums.map((album) => <AlbumCard key={album.id} album={{ ...album, artistId: album.artist_id, releaseDate: album.release_date, coverArt: album.cover_url }} artistName={album.artist} onPlay={playAlbum} />)}</div></section>}
        {show('playlists') && metadataState.results.playlists.length > 0 && <section className="mt-8"><SectionHeading title="Playlists" /><div data-cinematic-stagger className={grid}>{metadataState.results.playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onPlayPlaylist={store.catalogLoaded && !store.catalogError ? playPlaylist : undefined} />)}</div></section>}
        {metadataState.pagination.has_more && <button type="button" onClick={metadataState.loadMore} disabled={metadataState.loading} className="mx-auto mt-8 block rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{metadataState.loading ? 'Loading…' : 'Load More'}</button>}
      </>}
    </>}
  </div></div>
}

function ErrorState({ error, retry }) { return <div className="mt-8 rounded-xl border border-red-300/20 bg-red-300/[0.06] p-4"><p className="flex items-center gap-2 text-sm text-red-100"><AlertTriangle size={16} />{error.message || String(error)}</p><button type="button" onClick={retry} className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs text-white">Retry</button></div> }

function LyricsResults({ state, onPlay }) {
  if (state.validationError) return <p role="alert" className="mt-8 text-sm text-amber-200">{state.validationError}</p>
  if (state.loading && state.results.length === 0) return <p role="status" className="mt-8 text-sm text-zinc-400">Searching lyrics…</p>
  if (state.error) return <ErrorState error={state.error} retry={state.retry} />
  return <>
    {state.searchMode === 'keyword_fallback' && !state.bannerDismissed && <div role="status" className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-amber-200/20 bg-amber-200/[0.08] p-3 text-sm text-amber-100"><span>AI search was unavailable. Keyword lyrics search was used.</span><button type="button" onClick={state.dismissBanner} aria-label="Dismiss fallback notice" className="text-xs text-amber-200 underline">Dismiss</button></div>}
    {state.results.length === 0 ? <div className="mt-8"><EmptyState icon={SearchX} title="No lyric matches" description="Try another lyric fragment with at least three words." /></div> : <section className="mt-8"><SectionHeading title="Lyrics matches" /><div className="mt-3 rounded-xl bg-white/[0.025] p-1 sm:p-2">{state.results.map((track, index) => <div key={`${track.id}-${index}`}><SongRow track={track} index={index} showPlays onPlay={onPlay} /><p className="ml-14 -mt-1 mb-2 pr-3 text-xs italic text-zinc-500">{track.matched_lyric || 'Lyric context unavailable.'}</p></div>)}</div></section>}
    {state.pagination.has_more && <button type="button" onClick={state.loadMore} disabled={state.loading} className="mx-auto mt-8 block rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{state.loading ? 'Loading…' : 'Load More'}</button>}
  </>
}

function SemanticResults({ state, onPlay }) {
  if (state.validationError) return <p role="alert" className="mt-8 text-sm text-amber-200">{state.validationError}</p>
  if (state.loading && state.results.length === 0) return <p role="status" className="mt-8 text-sm text-zinc-400">Searching by meaning…</p>
  if (state.error?.status === 401) return <LoginRequired description="Đăng nhập để tìm nhạc theo tâm trạng hoặc ngữ cảnh." />
  if (state.error) return <ErrorState error={state.error} retry={state.retry} />
  return <>
    {state.searchMode === 'keyword_fallback' && <div role="status" className="mt-6 rounded-xl border border-amber-200/20 bg-amber-200/[0.08] p-3 text-sm text-amber-100">Semantic search is temporarily unavailable. Showing keyword results.</div>}
    {state.results.length === 0 ? <div className="mt-8"><EmptyState icon={SearchX} title="No matching songs" description="Try another mood, emotion, or context." /></div> : <section className="mt-8"><SectionHeading title="Semantic matches" /><div className="mt-3 rounded-xl bg-white/[0.025] p-1 sm:p-2">{state.results.map((track, index) => <div key={`${track.id}-${index}`}><SongRow track={track} index={index} showPlays onPlay={onPlay} />{track.ai_reason && <p className="ml-14 -mt-1 mb-2 pr-3 text-xs text-zinc-500">{track.ai_reason}</p>}</div>)}</div></section>}
    {state.pagination.has_more && <button type="button" onClick={state.loadMore} disabled={state.loading} className="mx-auto mt-8 block rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{state.loading ? 'Loading…' : 'Load More'}</button>}
  </>
}
