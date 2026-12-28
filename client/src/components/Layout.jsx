import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Search,
  Compass,
  Clapperboard,
  MessageCircle,
  Heart,
  PlusSquare,
  Menu,
  Moon,
  Sun,
  Monitor,
  Settings,
  Bookmark,
  LogOut,
  LogIn,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api, formatRelativeTime } from '../api/client';
import Avatar from './Avatar';
import CreatePostModal from './CreatePostModal';
import { BrandMark, DropdownMenu, IconButton } from './ui';

export default function Layout() {
  const { user, logout, refreshUser, openAuthModal, requireAuthAction } = useAuth();
  const {
    onlineIds,
    notifications,
    unreadNotifCount,
    totalUnreadMessages,
    markAllNotificationsRead,
  } = useSocket();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const { showToast } = useToast();

  const [drawer, setDrawer] = useState(null); // 'search' | 'notifs' | null
  const [createOpen, setCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [hideBottomBar, setHideBottomBar] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const isMessagesPage = location.pathname.startsWith('/messages');
  const collapsed = Boolean(drawer) || isMessagesPage;

  // Hide mobile bottom tab bar while scrolling down, restore on scroll up
  useEffect(() => {
    let lastY = window.scrollY;
    function onScroll() {
      const y = window.scrollY;
      if (y > 80 && y > lastY + 8) {
        setHideBottomBar(true);
      } else if (y < lastY - 8 || y <= 40) {
        setHideBottomBar(false);
      }
      lastY = y;
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setDrawer(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearching(false);
      return undefined;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get(`/users/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(data.users || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 160);
    return () => clearTimeout(t);
  }, [searchQuery]);

  async function handleRequest(id, action) {
    try {
      await api.post(`/users/${id}/${action}`);
      await refreshUser();
    } catch {
      showToast("Couldn't update request. Try again.", 'error');
    }
  }

  const navLinkClass = (active) =>
    `flex items-center gap-3.5 px-3 py-2.5 rounded-[8px] transition-colors duration-[120ms] hover:bg-[var(--color-bg-hover)] ${
      active ? 'font-semibold text-[var(--color-text)]' : 'font-normal text-[var(--color-text)]'
    }`;

  const moreMenuItems = user
    ? [
        {
          label: 'Settings',
          icon: Settings,
          onSelect: () => navigate('/settings'),
        },
        {
          label: 'Saved',
          icon: Bookmark,
          onSelect: () => navigate(`/profile/${user?.username}?tab=saved`),
        },
        { divider: true },
        {
          label: 'Theme: System',
          icon: Monitor,
          active: preference === 'system',
          onSelect: () => setPreference('system'),
        },
        {
          label: 'Theme: Light',
          icon: Sun,
          active: preference === 'light',
          onSelect: () => setPreference('light'),
        },
        {
          label: 'Theme: Dark',
          icon: Moon,
          active: preference === 'dark',
          onSelect: () => setPreference('dark'),
        },
        { divider: true },
        {
          label: 'Log out',
          icon: LogOut,
          danger: true,
          onSelect: logout,
        },
      ]
    : [
        {
          label: 'Sign in',
          icon: LogIn,
          onSelect: () => openAuthModal('login'),
        },
        { divider: true },
        {
          label: 'Theme: System',
          icon: Monitor,
          active: preference === 'system',
          onSelect: () => setPreference('system'),
        },
        {
          label: 'Theme: Light',
          icon: Sun,
          active: preference === 'light',
          onSelect: () => setPreference('light'),
        },
        {
          label: 'Theme: Dark',
          icon: Moon,
          active: preference === 'dark',
          onSelect: () => setPreference('dark'),
        },
      ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between fixed top-0 left-0 h-screen bg-[var(--color-bg)] border-r border-[var(--color-border)] px-3 py-5 z-40 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[72px] rail:w-[244px]'
        }`}
      >
        <div>
          <button
            type="button"
            onClick={() => {
              setDrawer(null);
              navigate('/');
            }}
            aria-label="Meridian home"
            className="h-11 px-2 mb-5 flex items-center w-full text-left"
          >
            {collapsed ? (
              <BrandMark compact />
            ) : (
              <>
                <span className="hidden rail:inline-flex">
                  <BrandMark />
                </span>
                <span className="rail:hidden inline-flex">
                  <BrandMark compact />
                </span>
              </>
            )}
          </button>

          <nav aria-label="Primary navigation" className="space-y-1">
            <NavLink to="/" end aria-label="Home" onClick={() => setDrawer(null)} className={({ isActive }) => navLinkClass(isActive && !drawer)}>
              {({ isActive }) => (
                <>
                  <Home
                    className="w-6 h-6 shrink-0"
                    strokeWidth={isActive && !drawer ? 2.4 : 1.75}
                    fill={isActive && !drawer ? 'currentColor' : 'none'}
                  />
                  {!collapsed && <span className="hidden rail:inline text-[15px]">Home</span>}
                </>
              )}
            </NavLink>

            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'search' ? null : 'search'))}
              aria-label="Search"
              aria-pressed={drawer === 'search'}
              className={`w-full ${navLinkClass(drawer === 'search')}`}
            >
              <Search className="w-6 h-6 shrink-0" strokeWidth={drawer === 'search' ? 2.4 : 1.75} />
              {!collapsed && <span className="hidden rail:inline text-[15px]">Search</span>}
            </button>

            <NavLink to="/explore" aria-label="Explore" onClick={() => setDrawer(null)} className={({ isActive }) => navLinkClass(isActive && !drawer)}>
              {({ isActive }) => (
                <>
                  <Compass
                    className="w-6 h-6 shrink-0"
                    strokeWidth={isActive && !drawer ? 2.4 : 1.75}
                  />
                  {!collapsed && <span className="hidden rail:inline text-[15px]">Explore</span>}
                </>
              )}
            </NavLink>

            <NavLink to="/reels" aria-label="Reels" onClick={() => setDrawer(null)} className={({ isActive }) => navLinkClass(isActive && !drawer)}>
              {({ isActive }) => (
                <>
                  <Clapperboard
                    className="w-6 h-6 shrink-0"
                    strokeWidth={isActive && !drawer ? 2.4 : 1.75}
                  />
                  {!collapsed && <span className="hidden rail:inline text-[15px]">Reels</span>}
                </>
              )}
            </NavLink>

            <button
              type="button"
              aria-label="Messages"
              onClick={() => requireAuthAction(() => {
                setDrawer(null);
                navigate('/messages');
              })}
              className={`w-full ${navLinkClass(isMessagesPage && !drawer)}`}
            >
              <div className="relative">
                <MessageCircle
                  className="w-6 h-6 shrink-0"
                  strokeWidth={isMessagesPage && !drawer ? 2.4 : 1.75}
                  fill={isMessagesPage && !drawer ? 'currentColor' : 'none'}
                />
                {totalUnreadMessages > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-danger)] text-white text-[11px] font-semibold flex items-center justify-center">
                    {totalUnreadMessages > 9 ? '9+' : totalUnreadMessages}
                  </span>
                )}
              </div>
              {!collapsed && <span className="hidden rail:inline text-[15px]">Messages</span>}
            </button>

            <button
              type="button"
              onClick={() =>
                requireAuthAction(() => setDrawer((d) => (d === 'notifs' ? null : 'notifs')))
              }
              aria-label="Notifications"
              aria-pressed={drawer === 'notifs'}
              className={`w-full ${navLinkClass(drawer === 'notifs')}`}
            >
              <div className="relative">
                <Heart
                  className="w-6 h-6 shrink-0"
                  strokeWidth={drawer === 'notifs' ? 2.4 : 1.75}
                  fill={drawer === 'notifs' ? 'currentColor' : 'none'}
                />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--color-danger)] ring-2 ring-[var(--color-bg)]" />
                )}
              </div>
              {!collapsed && <span className="hidden rail:inline text-[15px]">Notifications</span>}
            </button>

            <button
              type="button"
              onClick={() => requireAuthAction(() => setCreateOpen(true))}
              aria-label="Create post"
              className={`w-full ${navLinkClass(false)}`}
            >
              <PlusSquare className="w-6 h-6 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="hidden rail:inline text-[15px]">Create</span>}
            </button>

            {user ? (
              <NavLink
                to={`/profile/${user.username}`}
                onClick={() => setDrawer(null)}
                className={({ isActive }) => navLinkClass(isActive && !drawer)}
              >
                <Avatar user={user} size="xs" />
                {!collapsed && <span className="hidden rail:inline text-[15px]">Profile</span>}
              </NavLink>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className={`w-full ${navLinkClass(false)} text-[var(--color-accent)] font-semibold`}
              >
                <LogIn className="w-6 h-6 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span className="hidden rail:inline text-[15px]">Sign in</span>}
              </button>
            )}
          </nav>
        </div>

        {/* Bottom More Menu */}
        <DropdownMenu
          align="left"
          direction="up"
          items={moreMenuItems}
          trigger={
            <button type="button" aria-label="More options" className={`w-full ${navLinkClass(false)}`}>
              <Menu className="w-6 h-6 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="hidden rail:inline text-[15px]">More</span>}
            </button>
          }
        />
      </aside>

      {/* Slide-out Search / Notifications Drawer */}
      <AnimatePresence>
        {drawer && (
          <motion.div
            data-lenis-prevent
            initial={{ x: -320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -320, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="hidden md:flex flex-col fixed top-0 left-[72px] h-screen w-[380px] bg-[var(--color-bg)] border-r border-[var(--color-border)] shadow-floating z-30"
          >
            {drawer === 'search' ? (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-[var(--color-border)]">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-[20px] font-semibold">Search</h2>
                    <IconButton label="Close search" size="sm" onClick={() => setDrawer(null)}>
                      <X className="w-5 h-5" strokeWidth={1.75} />
                    </IconButton>
                  </div>
                  <div className="relative">
                    <input
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search people"
                      aria-label="Search people"
                      className="w-full h-10 px-3.5 pr-9 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-[var(--color-text)] placeholder:text-[var(--color-text-secondary)] focus:outline-none focus:border-[var(--color-border-strong)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto scroll-contain p-3 space-y-1">
                  {searching ? (
                    <div className="space-y-2 p-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-full shimmer-bg" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-3 w-28 rounded shimmer-bg" />
                            <div className="h-2.5 w-20 rounded shimmer-bg" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="py-12 text-center text-[14px] text-[var(--color-text-secondary)]">
                      {searchQuery ? 'No accounts found.' : 'Search for people by name or username.'}
                    </div>
                  ) : (
                    searchResults.map((member) => (
                      <button
                        key={member._id}
                        type="button"
                        onClick={() => {
                          navigate(`/profile/${member.username}`);
                          setDrawer(null);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-2 rounded-[8px] hover:bg-[var(--color-bg-hover)] transition-colors flex items-center gap-3 text-left"
                      >
                        <Avatar user={member} size="md" online={onlineIds.includes(member._id)} />
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold truncate">{member.username}</div>
                          <div className="text-[13px] text-[var(--color-text-secondary)] truncate">
                            {member.name}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-[var(--color-border)] flex items-center justify-between">
                  <h2 className="text-[20px] font-semibold">Notifications</h2>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[13px] font-medium text-[var(--color-accent)] hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-4 h-4" /> Mark read
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
                  {(user?.incomingRequests || []).length > 0 && (
                    <div className="space-y-2.5 pb-4 border-b border-[var(--color-border)]">
                      <div className="text-[13px] font-semibold">Follow requests</div>
                      {user.incomingRequests.map((reqUser) => (
                        <div key={reqUser._id} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar user={reqUser} size="md" />
                            <div className="min-w-0">
                              <div className="text-[14px] font-semibold truncate">
                                {reqUser.username}
                              </div>
                              <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                                {reqUser.name}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRequest(reqUser._id, 'accept')}
                              className="ig-btn-blue h-8 px-3 text-[13px]"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequest(reqUser._id, 'decline')}
                              className="ig-btn-gray h-8 px-2.5 text-[13px]"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center text-[14px] text-[var(--color-text-secondary)]">
                        No recent activity.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n._id} className="flex items-center gap-3">
                          <Avatar user={n.actor} size="md" />
                          <div className="text-[14px] flex-1 leading-snug">
                            <span>{n.message}</span>{' '}
                            <span className="text-[var(--color-text-secondary)] text-[12px]">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Top Bar */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-[var(--color-bg)] border-b border-[var(--color-border)] px-4 flex items-center justify-between z-30">
        <button type="button" onClick={() => navigate('/')} aria-label="Meridian home">
          <BrandMark />
        </button>
        <div className="flex items-center gap-1">
          {!user && (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="mr-1 px-3 py-1.5 rounded-[8px] bg-[var(--color-accent)] text-white text-[13px] font-semibold"
            >
              Sign in
            </button>
          )}
          <IconButton
            label="Notifications"
            onClick={() => requireAuthAction(() => navigate('/notifications'))}
          >
            <div className="relative">
              <Heart className="w-6 h-6" strokeWidth={1.75} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--color-danger)] ring-2 ring-[var(--color-bg)]" />
              )}
            </div>
          </IconButton>
          <IconButton
            label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setPreference(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-5 h-5" strokeWidth={1.75} />
            ) : (
              <Moon className="w-5 h-5" strokeWidth={1.75} />
            )}
          </IconButton>
          <IconButton
            label="Messages"
            onClick={() => requireAuthAction(() => navigate('/messages'))}
          >
            <div className="relative">
              <MessageCircle className="w-6 h-6" strokeWidth={1.75} />
              {totalUnreadMessages > 0 && (
                <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--color-danger)] text-white text-[10px] font-semibold flex items-center justify-center">
                  {totalUnreadMessages > 9 ? '9+' : totalUnreadMessages}
                </span>
              )}
            </div>
          </IconButton>
          <DropdownMenu
            align="right"
            items={moreMenuItems}
            trigger={
              <IconButton label="More options">
                <Menu className="w-6 h-6" strokeWidth={1.75} />
              </IconButton>
            }
          />
        </div>
      </header>

      {/* Main Content Stage */}
      <main
        onClick={() => drawer && setDrawer(null)}
        className={`flex-1 min-w-0 pt-14 md:pt-0 pb-14 md:pb-0 transition-all duration-200 ${
          collapsed ? 'md:ml-[72px]' : 'md:ml-[72px] rail:ml-[244px]'
        }`}
      >
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Mobile Bottom Tab Bar (auto-hides on scroll down) */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-bg)] border-t border-[var(--color-border)] pb-safe z-30 transition-transform duration-200 ${
          hideBottomBar && !isMessagesPage ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="h-[52px] flex items-center justify-around">
          <NavLink to="/" end aria-label="Home" className="p-2">
            {({ isActive }) => (
              <Home
                className="w-6 h-6"
                strokeWidth={isActive ? 2.4 : 1.75}
                fill={isActive ? 'currentColor' : 'none'}
              />
            )}
          </NavLink>
          <NavLink to="/explore" aria-label="Search and explore" className="p-2">
            {({ isActive }) => <Search className="w-6 h-6" strokeWidth={isActive ? 2.4 : 1.75} />}
          </NavLink>
          <button
            type="button"
            aria-label="Create post"
            onClick={() => requireAuthAction(() => setCreateOpen(true))}
            className="p-2"
          >
            <PlusSquare className="w-6 h-6" strokeWidth={1.75} />
          </button>
          <NavLink to="/reels" aria-label="Reels" className="p-2">
            {({ isActive }) => (
              <Clapperboard className="w-6 h-6" strokeWidth={isActive ? 2.4 : 1.75} />
            )}
          </NavLink>
          {user ? (
            <NavLink to={`/profile/${user.username}`} aria-label="Profile" className="p-2">
              <Avatar user={user} size="xs" />
            </NavLink>
          ) : (
            <button
              type="button"
              aria-label="Sign in"
              onClick={() => openAuthModal('login')}
              className="p-2 text-[var(--color-accent)]"
            >
              <LogIn className="w-6 h-6" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </nav>

      <CreatePostModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
