import { useEffect } from 'react'
import AuthPage from '../pages/Auth/AuthPage.jsx'
import OAuthCallback from '../pages/Auth/OAuthCallback.jsx'
import PasswordRecoveryPage from '../pages/Auth/PasswordRecoveryPage.jsx'
import AccountSettings from '../pages/Settings/AccountSettings.jsx'
import HomePage from '../pages/Home/HomePage.jsx'
import PlaylistDetailPage from '../pages/PlaylistDetail/PlaylistDetailPage.jsx'
import SearchPage from '../pages/Search/SearchPage.jsx'
import ExplorePage from '../pages/Explore/ExplorePage.jsx'
import ChartsPage from '../pages/Charts/ChartsPage.jsx'
import AlbumPage from '../pages/Album/AlbumPage.jsx'
import ArtistPage from '../pages/Artist/ArtistPage.jsx'
import FollowingPage from '../pages/Artist/FollowingPage.jsx'
import LibraryPage from '../pages/Library/LibraryPage.jsx'
import HistoryPage from '../pages/History/HistoryPage.jsx'
import AIPlaylistPage from '../pages/AIPlaylist/AIPlaylistPage.jsx'
import StudioPage from '../pages/Studio/StudioPage.jsx'
import ArtistDashboardPage from '../pages/Studio/ArtistDashboardPage.jsx'
import AdminPage from '../pages/Admin/AdminPage.jsx'
import PlaylistInvitationsPage from '../pages/PlaylistInvitations/PlaylistInvitationsPage.jsx'
import NewAlbumsPage from '../pages/Collections/NewAlbumsPage.jsx'
import ForYouPlaylistsPage from '../pages/Collections/ForYouPlaylistsPage.jsx'
import GenresPage from '../pages/Collections/GenresPage.jsx'
import IconGallery from '../pages/Design/IconGallery.jsx'
import { NotFound } from '../components/common/ui.jsx'
import { useLocation } from '../utils/navigation.jsx'
import { decodeArtistRouteId } from '../utils/artistRoute.js'
import { isListenerPath, listenerRouteEvent } from '../utils/listenerRoutes.js'

const routes = [
  { pattern: /^\/$/, render: () => <HomePage /> },
  { pattern: /^\/login$/, render: () => <AuthPage mode="login" /> },
  { pattern: /^\/register$/, render: () => <AuthPage mode="register" /> },
  { pattern: /^\/forgot-password$/, render: () => <PasswordRecoveryPage mode="forgot" /> },
  { pattern: /^\/reset-password$/, render: () => <PasswordRecoveryPage mode="reset" /> },
  { pattern: /^\/auth\/callback$/, render: () => <OAuthCallback /> },
  { pattern: /^\/settings\/account$/, render: () => <AccountSettings /> },
  { pattern: /^\/search$/, render: () => <SearchPage /> },
  { pattern: /^\/explore$/, render: () => <ExplorePage /> },
  { pattern: /^\/charts$/, render: () => <ChartsPage /> },
  { pattern: /^\/albums\/new$/, render: () => <NewAlbumsPage /> },
  { pattern: /^\/playlists\/for-you$/, render: () => <ForYouPlaylistsPage /> },
  { pattern: /^\/genres$/, render: () => <GenresPage /> },
  { pattern: /^\/icon-gallery$/, render: () => <IconGallery /> },
  { pattern: /^\/library$/, render: () => <LibraryPage /> },
  { pattern: /^\/following$/, render: () => <FollowingPage /> },
  { pattern: /^\/history$/, render: () => <HistoryPage /> },
  { pattern: /^\/(?:notifications|playlist-invitations)$/, render: () => <PlaylistInvitationsPage /> },
  { pattern: /^\/ai-playlist$/, render: () => <AIPlaylistPage /> },
  { pattern: /^\/studio$/, render: () => <StudioPage /> },
  { pattern: /^\/studio\/dashboard$/, render: () => <ArtistDashboardPage /> },
  { pattern: /^\/admin$/, render: () => <AdminPage /> },
  { pattern: /^\/playlist\/([^/]+)$/, render: ([id]) => <PlaylistDetailPage key={id} playlistId={decodeURIComponent(id)} /> },
  { pattern: /^\/album\/([^/]+)$/, render: ([id]) => <AlbumPage key={id} albumId={decodeURIComponent(id)} /> },
  { pattern: /^\/artist\/([^/]+)$/, render: ([id]) => <ArtistPage key={id} artistId={decodeArtistRouteId(id)} /> },
]

export default function AppRouter() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (isListenerPath(pathname)) window.dispatchEvent(new CustomEvent(listenerRouteEvent, { detail: pathname }))
  }, [pathname])

  return renderRoute(pathname)
}

// The page element for an address; unknown addresses get the not-found page.
export function renderRoute(pathname) {
  for (const route of routes) {
    const match = pathname.match(route.pattern)
    if (match) return route.render(match.slice(1))
  }
  return <NotFound title="Không tìm thấy trang" />
}
