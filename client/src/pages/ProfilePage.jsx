import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Grid, Bookmark, Heart, MessageCircle, BadgeCheck, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostLightbox from '../components/PostLightbox';
import SmoothImage from '../components/SmoothImage';

export default function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const { openChatWithUser } = useSocket();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [tab, setTab] = useState('posts');
  const [relation, setRelation] = useState('none');
  const [selectedPost, setSelectedPost] = useState(null);
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);

  const loadProfile = useCallback(async () => {
    const { data } = await api.get(`/users/${username}`);
    setProfile(data.user);
    setPosts(data.posts || []);
    setRelation(data.relation);
    setEditForm({
      name: data.user.name || '',
      headline: data.user.headline || '',
      bio: data.user.bio || '',
      website: data.user.website || '',
    });

    if (data.relation === 'self') {
      const savedRes = await api.get('/posts?filter=saved');
      const sPosts = savedRes.data.posts || [];
      setSavedPosts(sPosts);
      setSavedIds(sPosts.map((p) => p._id));
    }
  }, [username]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Lock background scroll and support Escape on Edit Profile modal
  useEffect(() => {
    if (!editing) return;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKey(e) {
      if (e.key === 'Escape') setEditing(false);
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      window.__meridianLenis?.start();
    };
  }, [editing]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const form = new FormData();
      Object.entries(editForm).forEach(([k, v]) => form.append(k, v));
      if (avatarFile) form.append('avatar', avatarFile);
      await api.put('/users/profile', form);
      setEditing(false);
      setAvatarFile(null);
      showToast('Profile updated');
      await Promise.all([loadProfile(), refreshUser()]);
    } catch {
      showToast('Could not update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleFollowAction() {
    if (!profile) return;
    const prevRel = relation;
    if (relation === 'none') {
      setRelation('outgoing');
      showToast(`Follow request sent to ${profile.username}`);
    } else if (relation === 'incoming') {
      setRelation('connected');
      showToast(`Now connected with ${profile.username}`);
    }
    try {
      if (prevRel === 'none') await api.post(`/users/${profile._id}/connect`);
      if (prevRel === 'incoming') await api.post(`/users/${profile._id}/accept`);
      await Promise.all([loadProfile(), refreshUser()]);
    } catch {
      setRelation(prevRel);
      showToast('Action failed', 'error');
    }
  }

  async function handleToggleSave(postId) {
    const alreadySaved = savedIds.includes(postId);
    const prevIds = savedIds;
    setSavedIds(alreadySaved ? savedIds.filter((id) => id !== postId) : [...savedIds, postId]);
    if (alreadySaved) {
      setSavedPosts((prev) => prev.filter((p) => p._id !== postId));
    }
    showToast(alreadySaved ? 'Removed from saved' : 'Saved post');
    try {
      const { data } = await api.post(`/posts/${postId}/save`);
      setSavedIds(data.savedIds || []);
    } catch {
      setSavedIds(prevIds);
      showToast('Could not update saved posts', 'error');
    }
  }

  if (!profile) {
    return (
      <div className="max-w-[935px] mx-auto px-4 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row items-center gap-8 sm:gap-16">
          <div className="w-[150px] h-[150px] rounded-full shimmer-bg shrink-0" />
          <div className="flex-1 w-full space-y-3">
            <div className="h-6 w-40 rounded shimmer-bg" />
            <div className="h-4 w-64 rounded shimmer-bg" />
            <div className="h-4 w-52 rounded shimmer-bg" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[1, 2, 3].map((n) => (
            <div key={n} className="aspect-square shimmer-bg" />
          ))}
        </div>
      </div>
    );
  }

  const displayedPosts = tab === 'saved' ? savedPosts : posts;

  return (
    <div className="max-w-[935px] mx-auto px-4 py-8">
      {/* Instagram Profile Header */}
      <header className="flex flex-col sm:flex-row items-center sm:items-start gap-8 sm:gap-16 pb-10 border-b border-ig-border dark:border-ig-darkBorder">
        <div className="shrink-0">
          <Avatar user={profile} size="xl" ring />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-normal">{profile.username}</h1>
              {profile.verified && (
                <BadgeCheck className="w-5 h-5 text-ig-blue" fill="#0095F6" color="#fff" />
              )}
            </div>

            {relation === 'self' ? (
              <button onClick={() => setEditing(true)} className="ig-btn-gray">
                Edit profile
              </button>
            ) : (
              <>
                <button
                  onClick={handleFollowAction}
                  className={
                    relation === 'connected' || relation === 'outgoing'
                      ? 'ig-btn-gray'
                      : 'ig-btn-blue'
                  }
                >
                  {relation === 'connected'
                    ? 'Following'
                    : relation === 'outgoing'
                    ? 'Requested'
                    : relation === 'incoming'
                    ? 'Confirm'
                    : 'Follow'}
                </button>
                <button
                  onClick={async () => {
                    await openChatWithUser(profile._id);
                    navigate('/messages');
                  }}
                  className="ig-btn-gray"
                >
                  Message
                </button>
              </>
            )}
          </div>

          {/* Stats Row */}
          <div className="flex items-center justify-center sm:justify-start gap-8 text-[15px]">
            <span>
              <strong>{posts.length}</strong> posts
            </span>
            <span>
              <strong>{profile.connections?.length || 0}</strong> followers
            </span>
            <span>
              <strong>{profile.connections?.length || 0}</strong> following
            </span>
          </div>

          {/* Bio Block */}
          <div className="text-sm space-y-0.5">
            <div className="font-semibold">{profile.name}</div>
            {profile.headline && (
              <div className="text-ig-muted dark:text-ig-darkMuted">{profile.headline}</div>
            )}
            {profile.bio && <p className="whitespace-pre-wrap">{profile.bio}</p>}
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="text-[#00376B] dark:text-[#E0F1FF] font-semibold hover:underline block"
              >
                {profile.website}
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Hairline Tabs: POSTS / SAVED */}
      <div className="flex justify-center gap-12 text-xs font-semibold tracking-widest uppercase">
        <button
          onClick={() => setTab('posts')}
          className={`flex items-center gap-1.5 py-4 border-t -mt-px transition-colors ${
            tab === 'posts'
              ? 'border-[#262626] dark:border-white text-[#262626] dark:text-white'
              : 'border-transparent text-ig-muted hover:text-[#262626] dark:hover:text-white'
          }`}
        >
          <Grid className="w-3.5 h-3.5" /> Posts
        </button>

        {relation === 'self' && (
          <button
            onClick={() => setTab('saved')}
            className={`flex items-center gap-1.5 py-4 border-t -mt-px transition-colors ${
              tab === 'saved'
                ? 'border-[#262626] dark:border-white text-[#262626] dark:text-white'
                : 'border-transparent text-ig-muted hover:text-[#262626] dark:hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" /> Saved
          </button>
        )}
      </div>

      {/* 3-Column Square Grid */}
      {displayedPosts.length === 0 ? (
        <div className="py-16 text-center text-sm text-ig-muted">No posts yet.</div>
      ) : (
        <div className="grid grid-cols-3 gap-1">
          {displayedPosts.map((post) => (
            <button
              key={post._id}
              onClick={() => setSelectedPost(post)}
              className="relative aspect-square bg-[#121212] overflow-hidden group text-left"
            >
              {post.image ? (
                <SmoothImage
                  src={post.image}
                  alt=""
                  wrapperClassName="w-full h-full"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1C1C24] to-[#2B2B36] p-4 flex items-center justify-center text-center">
                  <p className="text-white text-xs sm:text-sm line-clamp-4">{post.content}</p>
                </div>
              )}
              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-5 text-white font-semibold text-sm">
                <span className="flex items-center gap-1.5">
                  <Heart className="w-5 h-5" fill="#fff" /> {post.reactions?.length || 0}
                </span>
                <span className="flex items-center gap-1.5">
                  <MessageCircle className="w-5 h-5" fill="#fff" /> {post.comments?.length || 0}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <PostLightbox
        post={selectedPost}
        isSaved={selectedPost ? savedIds.includes(selectedPost._id) : false}
        onToggleSave={relation === 'self' ? handleToggleSave : undefined}
        onClose={() => setSelectedPost(null)}
        onUpdated={(updated) => {
          setSelectedPost(updated);
          setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
          setSavedPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
        }}
      />

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {editing && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setEditing(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveProfile}
              className="w-full max-w-md bg-white dark:bg-[#262626] rounded-xl border border-ig-border dark:border-ig-darkBorder p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-ig-border dark:border-ig-darkBorder pb-3">
                <h3 className="font-semibold">Edit profile</h3>
                <button type="button" onClick={() => setEditing(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <input
                placeholder="Name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder text-sm focus:outline-none focus:ring-2 focus:ring-ig-blue/40"
              />
              <input
                placeholder="Category / Title"
                value={editForm.headline}
                onChange={(e) => setEditForm({ ...editForm, headline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder text-sm focus:outline-none focus:ring-2 focus:ring-ig-blue/40"
              />
              <textarea
                rows={3}
                placeholder="Bio"
                value={editForm.bio}
                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ig-blue/40"
              />
              <input
                placeholder="Website"
                value={editForm.website}
                onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder text-sm focus:outline-none focus:ring-2 focus:ring-ig-blue/40"
              />

              <label className="ig-btn-gray w-full cursor-pointer text-xs">
                {avatarFile ? avatarFile.name : 'Change profile photo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                />
              </label>

              <button type="submit" disabled={savingProfile} className="ig-btn-blue w-full py-2">
                {savingProfile ? 'Saving...' : 'Submit'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
