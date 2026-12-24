import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Search,
  Compass,
  MessageCircle,
  Heart,
  PlusSquare,
  Menu,
  Moon,
  Sun,
  LogOut,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { api, formatRelativeTime } from '../api/client';
import Avatar from './Avatar';
import CreatePostModal from './CreatePostModal';

export default function Layout() {
  const { user, logout, refreshUser } = useAuth();
  const {
    onlineIds,
    notifications,
    unreadNotifCount,
    totalUnreadMessages,
    markAllNotificationsRead,
  } = useSocket();
  const { showToast } = useToast();

  const [drawer, setDrawer] = useState(null); // 'search' | 'notifs' | null
  const [createOpen, setCreateOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('meridian_theme') === 'dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const moreRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();
  const isMessagesPage = location.pathname.startsWith('/messages');
  const collapsed = Boolean(drawer) || isMessagesPage;

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('meridian_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('meridian_theme', 'light');
    }
  }, [dark]);

  // Close drawer or More menu on Escape, and More menu on outside click
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setDrawer(null);
        setMoreOpen(false);
      }
    }
    function onMouseDown(e) {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearching(false);
      return;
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
      showToast(action === 'accept' ? 'Follow request accepted' : 'Request removed');
    } catch {
      showToast('Could not update request', 'error');
    }
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black text-[#262626] dark:text-[#F5F5F5] flex">
      {/* Left Instagram Navigation Rail */}
      <aside
        className={`hidden md:flex flex-col justify-between fixed top-0 left-0 h-screen bg-white dark:bg-black border-r border-ig-border dark:border-ig-darkBorder px-3 py-6 z-40 transition-all duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-[72px] xl:w-[244px]'
        }`}
      >
        <div>
          {/* Wordmark */}
          <button
            onClick={() => {
              setDrawer(null);
              navigate('/');
            }}
            className="h-12 px-3 mb-6 flex items-center w-full text-left active:scale-95 transition-transform"
          >
            {collapsed ? (
              <span className="font-logo text-3xl text-[#262626] dark:text-white">M</span>
            ) : (
              <>
                <span className="hidden xl:inline font-logo text-[34px] tracking-wide text-[#262626] dark:text-white leading-none">
                  Meridian
                </span>
                <span className="xl:hidden font-logo text-3xl text-[#262626] dark:text-white">
                  M
                </span>
              </>
            )}
          </button>

          {/* Primary Nav Links */}
          <nav className="space-y-1">
            <NavLink
              to="/"
              end
              onClick={() => setDrawer(null)}
              className={({ isActive }) =>
                `flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 ${
                  isActive && !drawer ? 'font-bold' : 'font-normal'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Home className="w-6 h-6 shrink-0" strokeWidth={isActive && !drawer ? 2.6 : 1.9} />
                  {!collapsed && <span className="hidden xl:inline text-[16px]">Home</span>}
                </>
              )}
            </NavLink>

            <button
              onClick={() => setDrawer((d) => (d === 'search' ? null : 'search'))}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 ${
                drawer === 'search'
                  ? 'font-bold ring-1 ring-ig-border dark:ring-ig-darkBorder'
                  : 'font-normal'
              }`}
            >
              <Search className="w-6 h-6 shrink-0" strokeWidth={drawer === 'search' ? 2.6 : 1.9} />
              {!collapsed && <span className="hidden xl:inline text-[16px]">Search</span>}
            </button>

            <NavLink
              to="/network"
              onClick={() => setDrawer(null)}
              className={({ isActive }) =>
                `flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 ${
                  isActive && !drawer ? 'font-bold' : 'font-normal'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Compass className="w-6 h-6 shrink-0" strokeWidth={isActive ? 2.6 : 1.9} />
                  {!collapsed && <span className="hidden xl:inline text-[16px]">Explore</span>}
                </>
              )}
            </NavLink>

            <NavLink
              to="/messages"
              onClick={() => setDrawer(null)}
              className={({ isActive }) =>
                `relative flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 ${
                  isActive && !drawer ? 'font-bold' : 'font-normal'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="relative">
                    <MessageCircle className="w-6 h-6 shrink-0" strokeWidth={isActive ? 2.6 : 1.9} />
                    {totalUnreadMessages > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-ig-red text-white text-[11px] font-bold flex items-center justify-center">
                        {totalUnreadMessages}
                      </span>
                    )}
                  </div>
                  {!collapsed && <span className="hidden xl:inline text-[16px]">Messages</span>}
                </>
              )}
            </NavLink>

            <button
              onClick={() => setDrawer((d) => (d === 'notifs' ? null : 'notifs'))}
              className={`w-full relative flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 ${
                drawer === 'notifs'
                  ? 'font-bold ring-1 ring-ig-border dark:ring-ig-darkBorder'
                  : 'font-normal'
              }`}
            >
              <div className="relative">
                <Heart
                  className="w-6 h-6 shrink-0"
                  strokeWidth={drawer === 'notifs' ? 2.6 : 1.9}
                  fill={drawer === 'notifs' ? 'currentColor' : 'none'}
                />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-ig-red ring-2 ring-white dark:ring-black" />
                )}
              </div>
              {!collapsed && <span className="hidden xl:inline text-[16px]">Notifications</span>}
            </button>

            <button
              onClick={() => setCreateOpen(true)}
              className="w-full flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 font-normal"
            >
              <PlusSquare className="w-6 h-6 shrink-0" strokeWidth={1.9} />
              {!collapsed && <span className="hidden xl:inline text-[16px]">Create</span>}
            </button>

            <NavLink
              to={`/profile/${user?.username}`}
              onClick={() => setDrawer(null)}
              className={({ isActive }) =>
                `flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150 ${
                  isActive && !drawer ? 'font-bold' : 'font-normal'
                }`
              }
            >
              <Avatar user={user} size="xs" />
              {!collapsed && <span className="hidden xl:inline text-[16px]">Profile</span>}
            </NavLink>
          </nav>
        </div>

        {/* Bottom More Menu */}
        <div ref={moreRef} className="relative">
          <button
            onClick={() => setMoreOpen((s) => !s)}
            className="w-full flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition-all duration-150"
          >
            <Menu className="w-6 h-6 shrink-0" />
            {!collapsed && <span className="hidden xl:inline text-[16px]">More</span>}
          </button>

          <AnimatePresence>
            {moreOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="absolute bottom-14 left-0 w-60 bg-white dark:bg-[#262626] rounded-2xl shadow-2xl border border-ig-border dark:border-ig-darkBorder p-2 z-50"
              >
                <button
                  onClick={() => {
                    setDark((d) => !d);
                    setMoreOpen(false);
                  }}
                  className="w-full px-3.5 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-3 text-sm transition-colors"
                >
                  {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>Switch appearance</span>
                </button>
                <div className="my-1 border-t border-ig-border dark:border-ig-darkBorder" />
                <button
                  onClick={logout}
                  className="w-full px-3.5 py-3 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-3 text-sm text-ig-red font-medium transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log out</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* Slide-out Search / Notifications Drawer */}
      <AnimatePresence>
        {drawer && (
          <motion.div
            data-lenis-prevent
            initial={{ x: -340, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -340, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            className="hidden md:flex flex-col fixed top-0 left-[72px] h-screen w-[396px] bg-white dark:bg-black border-r border-ig-border dark:border-ig-darkBorder rounded-r-2xl shadow-2xl z-30"
          >
            {drawer === 'search' ? (
              <div className="flex flex-col h-full">
                <div className="p-6 border-b border-ig-border dark:border-ig-darkBorder">
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-2xl font-bold">Search</h2>
                    <button
                      onClick={() => setDrawer(null)}
                      className="text-ig-muted hover:text-[#262626] dark:hover:text-white transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search"
                      className="w-full px-4 py-2.5 pr-9 rounded-lg bg-[#EFEFEF] dark:bg-[#262626] text-sm focus:outline-none focus:ring-2 focus:ring-ig-blue/40 transition-shadow"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ig-muted hover:text-[#262626] dark:hover:text-white"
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
                        <div key={i} className="flex items-center gap-3 animate-pulse">
                          <div className="w-11 h-11 rounded-full bg-black/10 dark:bg-white/10" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-3 w-28 rounded bg-black/10 dark:bg-white/10" />
                            <div className="h-2.5 w-20 rounded bg-black/10 dark:bg-white/10" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="py-12 text-center text-sm text-ig-muted">
                      {searchQuery ? 'No accounts found.' : 'Search for people by name or username.'}
                    </div>
                  ) : (
                    searchResults.map((member) => (
                      <button
                        key={member._id}
                        onClick={() => {
                          navigate(`/profile/${member.username}`);
                          setDrawer(null);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-2.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex items-center gap-3 text-left"
                      >
                        <Avatar user={member} size="md" online={onlineIds.includes(member._id)} />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{member.username}</div>
                          <div className="text-xs text-ig-muted dark:text-ig-darkMuted truncate">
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
                <div className="p-6 border-b border-ig-border dark:border-ig-darkBorder flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Notifications</h2>
                  <button
                    onClick={() => {
                      markAllNotificationsRead();
                      showToast('All notifications marked read');
                    }}
                    className="text-xs font-semibold text-ig-blue hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark read
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
                  {(user?.incomingRequests || []).length > 0 && (
                    <div className="space-y-2.5 pb-4 border-b border-ig-border dark:border-ig-darkBorder">
                      <div className="text-sm font-bold">Follow requests</div>
                      {user.incomingRequests.map((reqUser) => (
                        <div key={reqUser._id} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar user={reqUser} size="md" />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{reqUser.username}</div>
                              <div className="text-xs text-ig-muted truncate">{reqUser.name}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => handleRequest(reqUser._id, 'accept')}
                              className="ig-btn-blue py-1 px-3 text-xs"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => handleRequest(reqUser._id, 'decline')}
                              className="ig-btn-gray py-1 px-2.5 text-xs"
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
                      <div className="py-10 text-center text-sm text-ig-muted">
                        No recent activity.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n._id} className="flex items-center gap-3">
                          <Avatar user={n.actor} size="md" />
                          <div className="text-sm flex-1 leading-snug">
                            <span>{n.message}</span>{' '}
                            <span className="text-ig-muted dark:text-ig-darkMuted text-xs">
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
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white/95 dark:bg-black/95 backdrop-blur-md border-b border-ig-border dark:border-ig-darkBorder px-4 flex items-center justify-between z-30">
        <button onClick={() => navigate('/')} className="font-logo text-3xl">
          Meridian
        </button>
        <div className="flex items-center gap-4">
          <button onClick={() => setCreateOpen(true)} className="active:scale-90 transition-transform">
            <PlusSquare className="w-6 h-6" />
          </button>
          <button onClick={() => setDark((d) => !d)} className="active:scale-90 transition-transform">
            {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Content Stage with Subtle Route Fade */}
      <main
        onClick={() => drawer && setDrawer(null)}
        className={`flex-1 min-w-0 pt-14 md:pt-0 pb-14 md:pb-0 transition-all duration-200 ease-out ${
          collapsed ? 'md:ml-[72px]' : 'md:ml-[72px] xl:ml-[244px]'
        }`}
      >
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-12 bg-white/95 dark:bg-black/95 backdrop-blur-md border-t border-ig-border dark:border-ig-darkBorder flex items-center justify-around z-30">
        <NavLink to="/" end className="p-2 active:scale-90 transition-transform">
          <Home className="w-6 h-6" />
        </NavLink>
        <NavLink to="/network" className="p-2 active:scale-90 transition-transform">
          <Compass className="w-6 h-6" />
        </NavLink>
        <button onClick={() => setCreateOpen(true)} className="p-2 active:scale-90 transition-transform">
          <PlusSquare className="w-6 h-6" />
        </button>
        <NavLink to="/messages" className="relative p-2 active:scale-90 transition-transform">
          <MessageCircle className="w-6 h-6" />
          {totalUnreadMessages > 0 && (
            <span className="absolute top-1 right-0 min-w-[16px] h-4 px-1 rounded-full bg-ig-red text-white text-[10px] font-bold flex items-center justify-center">
              {totalUnreadMessages}
            </span>
          )}
        </NavLink>
        <NavLink to={`/profile/${user?.username}`} className="p-2 active:scale-90 transition-transform">
          <Avatar user={user} size="xs" />
        </NavLink>
      </nav>

      <CreatePostModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
