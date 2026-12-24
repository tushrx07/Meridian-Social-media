import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Grid,
  Bookmark,
  Heart,
  MessageCircle,
  Archive,
  AtSign,
  Lock,
  Pin,
  Layers,
  MapPin,
  Briefcase,
  Link2,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostLightbox from '../components/PostLightbox';
import ConnectionsModal from '../components/ConnectionsModal';
import SmoothImage from '../components/SmoothImage';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Switch,
  Tabs,
  Textarea,
  VerifiedBadge,
} from '../components/ui';

function ProfileSkeleton() {
  return (
    <div className="max-w-[935px] mx-auto px-4 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row items-center gap-8 sm:gap-14">
        <div className="w-[140px] h-[140px] rounded-full bg-[var(--color-bg-subtle)] animate-pulse shrink-0" />
        <div className="flex-1 w-full space-y-3">
          <div className="h-6 w-40 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
          <div className="h-4 w-64 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
          <div className="h-4 w-52 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {[1, 2, 3].map((n) => (
          <div key={n} className="aspect-square bg-[var(--color-bg-subtle)] animate-pulse" />
        ))}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const { openChatWithUser } = useSocket();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [postCount, setPostCount] = useState(0);
  const [taggedPosts, setTaggedPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [archivedPosts, setArchivedPosts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [tab, setTab] = useState('posts');
  const [relation, setRelation] = useState('none');
  const [mutualCount, setMutualCount] = useState(0);
  const [privateLocked, setPrivateLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedPost, setSelectedPost] = useState(null);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editError, setEditError] = useState('');
  const [editForm, setEditForm] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/users/${encodeURIComponent(username)}`);
      setProfile(data.user);
      setPosts(data.posts || []);
      setPostCount(data.postCount ?? (data.posts?.length || 0));
      setRelation(data.relation);
      setMutualCount(data.mutualCount || 0);
      setPrivateLocked(Boolean(data.privateLocked));
      setEditForm({
        name: data.user.name || '',
        username: data.user.username || '',
        headline: data.user.headline || '',
        bio: data.user.bio || '',
        location: data.user.location || '',
        organization: data.user.organization || '',
        website: data.user.website || '',
        isPrivate: Boolean(data.user.isPrivate),
      });

      if (data.relation === 'self') {
        const [savedRes, archivedRes] = await Promise.all([
          api.get('/posts?filter=saved&limit=50'),
          api.get('/posts?filter=archived&limit=50'),
        ]);
        const sPosts = savedRes.data.posts || [];
        setSavedPosts(sPosts);
        setSavedIds(sPosts.map((p) => p._id));
        setArchivedPosts(archivedRes.data.posts || []);
      } else {
        setSavedPosts([]);
        setArchivedPosts([]);
        setTab((prev) => (prev === 'saved' || prev === 'archived' ? 'posts' : prev));
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Member not found.');
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    setTab('posts');
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (tab !== 'tagged' || !profile || privateLocked) return;
    api
      .get(`/users/${encodeURIComponent(profile.username)}/tagged`)
      .then(({ data }) => setTaggedPosts(data.posts || []))
      .catch(() => {});
  }, [tab, profile, privateLocked]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  function openEditModal() {
    setEditError('');
    setAvatarFile(null);
    setRemoveAvatar(false);
    setEditForm({
      name: profile.name || '',
      username: profile.username || '',
      headline: profile.headline || '',
      bio: profile.bio || '',
      location: profile.location || '',
      organization: profile.organization || '',
      website: profile.website || '',
      isPrivate: Boolean(profile.isPrivate),
    });
    setEditing(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setEditError('');
    try {
      const form = new FormData();
      Object.entries(editForm).forEach(([k, v]) => form.append(k, String(v)));
      if (avatarFile) form.append('avatar', avatarFile);
      if (removeAvatar && !avatarFile) form.append('removeAvatar', 'true');

      const { data } = await api.put('/users/profile', form);
      setEditing(false);
      setAvatarFile(null);
      setRemoveAvatar(false);
      showToast('Profile updated');
      await refreshUser();

      if (data.user?.username && data.user.username !== profile.username) {
        navigate(`/profile/${data.user.username}`, { replace: true });
      } else {
        await loadProfile();
      }
    } catch (err) {
      setEditError(err.response?.data?.error?.message || "Couldn't update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleRelationAction(action) {
    if (!profile) return;
    const prevRel = relation;
    try {
      if (action === 'connect') {
        setRelation('outgoing');
        await api.post(`/users/${profile._id}/connect`);
        showToast(`Request sent to ${profile.username}`);
      } else if (action === 'cancel') {
        setRelation('none');
        await api.post(`/users/${profile._id}/decline`);
        showToast('Request cancelled');
      } else if (action === 'accept') {
        setRelation('connected');
        await api.post(`/users/${profile._id}/accept`);
        showToast(`Connected with ${profile.username}`);
      } else if (action === 'decline') {
        setRelation('none');
        await api.post(`/users/${profile._id}/decline`);
        showToast('Request declined');
      } else if (action === 'disconnect') {
        setDisconnectOpen(false);
        setRelation('none');
        await api.delete(`/users/${profile._id}/disconnect`);
        showToast(`Disconnected from ${profile.username}`);
      }
      await Promise.all([loadProfile(), refreshUser()]);
    } catch {
      setRelation(prevRel);
      showToast("Couldn't update connection.", 'error');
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
      showToast("Couldn't update saved posts.", 'error');
    }
  }

  async function handleUnarchive(postId, e) {
    e.stopPropagation();
    try {
      const { data } = await api.post(`/posts/${postId}/archive`);
      if (!data.archived) {
        const restored = archivedPosts.find((p) => p._id === postId);
        setArchivedPosts((prev) => prev.filter((p) => p._id !== postId));
        if (restored) {
          setPosts((prev) => [{ ...restored, archivedAt: null }, ...prev]);
          setPostCount((c) => c + 1);
        }
        showToast('Post restored to profile');
      }
    } catch {
      showToast("Couldn't restore post.", 'error');
    }
  }

  if (loading) return <ProfileSkeleton />;

  if (error || !profile) {
    return (
      <div className="max-w-[600px] mx-auto px-4 py-12">
        <ErrorState
          title="Profile unavailable"
          description={error || 'This account may not exist.'}
          onRetry={loadProfile}
        />
      </div>
    );
  }

  const profileTabs = [
    { id: 'posts', label: 'Posts', icon: Grid },
    { id: 'tagged', label: 'Tagged', icon: AtSign },
    ...(relation === 'self'
      ? [
          { id: 'saved', label: 'Saved', icon: Bookmark },
          { id: 'archived', label: 'Archived', icon: Archive },
        ]
      : []),
  ];

  const displayedPosts =
    tab === 'saved'
      ? savedPosts
      : tab === 'archived'
        ? archivedPosts
        : tab === 'tagged'
          ? taggedPosts
          : posts;

  const connectionsCount = profile.connectionsCount ?? profile.connections?.length ?? 0;

  return (
    <div className="max-w-[935px] mx-auto px-4 py-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row items-center sm:items-start gap-8 sm:gap-14 pb-9 border-b border-[var(--color-border)]">
        <div className="shrink-0">
          <Avatar user={profile} size="xl" online={profile.isOnline} />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[20px] font-semibold text-[var(--color-text)]">
                {profile.username}
              </h1>
              {profile.verified && <VerifiedBadge size={16} />}
              {profile.isPrivate && (
                <Lock
                  className="w-4 h-4 text-[var(--color-text-secondary)]"
                  aria-label="Private account"
                />
              )}
            </div>

            {relation === 'self' ? (
              <Button variant="secondary" size="sm" onClick={openEditModal}>
                Edit profile
              </Button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {relation === 'connected' ? (
                  <Button variant="secondary" size="sm" onClick={() => setDisconnectOpen(true)}>
                    Connected
                  </Button>
                ) : relation === 'outgoing' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleRelationAction('cancel')}
                  >
                    Requested
                  </Button>
                ) : relation === 'incoming' ? (
                  <>
                    <Button size="sm" onClick={() => handleRelationAction('accept')}>
                      Confirm
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleRelationAction('decline')}
                    >
                      Decline
                    </Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => handleRelationAction('connect')}>
                    Connect
                  </Button>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await openChatWithUser(profile._id);
                    navigate('/messages');
                  }}
                >
                  Message
                </Button>
              </div>
            )}
          </div>

          {/* Stats row */}
          <div className="flex items-center justify-center sm:justify-start gap-7 text-[14px]">
            <span>
              <strong className="font-semibold">{postCount}</strong>{' '}
              <span className="text-[var(--color-text-secondary)]">
                {postCount === 1 ? 'post' : 'posts'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => !privateLocked && setConnectionsOpen(true)}
              className={privateLocked ? 'cursor-default' : 'hover:opacity-75'}
            >
              <strong className="font-semibold">{connectionsCount}</strong>{' '}
              <span className="text-[var(--color-text-secondary)]">
                {connectionsCount === 1 ? 'connection' : 'connections'}
              </span>
            </button>
            {mutualCount > 0 && (
              <span className="text-[13px] text-[var(--color-text-secondary)]">
                {mutualCount} mutual
              </span>
            )}
          </div>

          {/* Bio block */}
          <div className="text-[14px] space-y-1">
            <div className="font-semibold text-[var(--color-text)]">{profile.name}</div>
            {profile.headline && (
              <div className="text-[var(--color-text-secondary)]">{profile.headline}</div>
            )}
            {profile.bio && (
              <p className="whitespace-pre-wrap text-[var(--color-text)] leading-relaxed">
                {profile.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 pt-1 text-[13px] text-[var(--color-text-secondary)]">
              {profile.organization && (
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5" /> {profile.organization}
                </span>
              )}
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {profile.location}
                </span>
              )}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--color-accent)] font-medium hover:underline"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {profile.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      {privateLocked ? (
        <div className="py-12">
          <EmptyState
            icon={Lock}
            title="This account is private"
            description="Connect with this account to see their posts and connections."
          />
        </div>
      ) : (
        <>
          <div className="mb-5">
            <Tabs
              tabs={profileTabs}
              activeId={tab}
              onChange={setTab}
              ariaLabel="Profile sections"
            />
          </div>

          {displayedPosts.length === 0 ? (
            <EmptyState
              title={
                tab === 'saved'
                  ? 'No saved posts'
                  : tab === 'archived'
                    ? 'No archived posts'
                    : tab === 'tagged'
                      ? 'No tagged posts'
                      : 'No posts yet'
              }
              description={
                tab === 'saved'
                  ? 'Bookmark posts from the feed to find them here later.'
                  : tab === 'archived'
                    ? 'Posts you archive appear here and stay hidden from your profile.'
                    : tab === 'tagged'
                      ? 'Posts that mention this account appear here.'
                      : relation === 'self'
                        ? 'Use Create to share your first post.'
                        : 'Nothing shared yet.'
              }
            />
          ) : (
            <div className="grid grid-cols-3 gap-1">
              {displayedPosts.map((post) => {
                const cover = post.media?.[0]?.url || post.image;
                const isMulti = (post.media?.length || 0) > 1;
                return (
                  <button
                    key={post._id}
                    type="button"
                    onClick={() => setSelectedPost(post)}
                    className="relative aspect-square bg-[var(--color-bg-subtle)] overflow-hidden group text-left"
                  >
                    {cover ? (
                      <SmoothImage
                        src={cover}
                        alt={post.content || 'Post'}
                        wrapperClassName="w-full h-full"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[var(--color-bg-subtle)] border border-[var(--color-border)] p-4 flex items-center justify-center text-center">
                        <p className="text-[var(--color-text)] text-xs sm:text-sm line-clamp-4 leading-snug">
                          {post.content}
                        </p>
                      </div>
                    )}

                    <div className="absolute top-2 right-2 flex items-center gap-1.5">
                      {post.pinned && tab === 'posts' && (
                        <span className="p-1 rounded-[4px] bg-black/60 text-white" title="Pinned">
                          <Pin className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {isMulti && (
                        <span className="p-1 rounded-[4px] bg-black/60 text-white" title="Carousel">
                          <Layers className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>

                    {tab === 'archived' ? (
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => handleUnarchive(post._id, e)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') handleUnarchive(post._id, e);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-white text-[#1a1a1a] text-[12px] font-semibold"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </span>
                      </div>
                    ) : (
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-5 text-white font-semibold text-sm">
                        <span className="flex items-center gap-1.5">
                          <Heart className="w-5 h-5" fill="#fff" /> {post.reactions?.length || 0}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MessageCircle className="w-5 h-5" fill="#fff" />{' '}
                          {post.comments?.length || 0}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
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
          setTaggedPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
        }}
      />

      <ConnectionsModal
        username={profile.username}
        open={connectionsOpen}
        onClose={() => setConnectionsOpen(false)}
        isSelf={relation === 'self'}
        onChanged={loadProfile}
      />

      <Modal
        open={disconnectOpen}
        onClose={() => setDisconnectOpen(false)}
        title={`Disconnect from ${profile.username}?`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDisconnectOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => handleRelationAction('disconnect')}>
              Disconnect
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--color-text-secondary)]">
          You can send a new connection request later.
        </p>
      </Modal>

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit profile"
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button disabled={savingProfile} onClick={handleSaveProfile}>
              {savingProfile ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          {editError && (
            <div className="px-3 py-2 rounded-[6px] border border-[var(--color-danger)] text-[var(--color-danger)] text-[13px]">
              {editError}
            </div>
          )}

          <div className="flex items-center gap-4">
            <Avatar
              user={{
                ...profile,
                avatar: removeAvatar ? '' : avatarPreview || profile.avatar,
              }}
              size="lg"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer inline-flex items-center px-3 py-1.5 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[13px] font-medium">
                Change photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    setAvatarFile(e.target.files?.[0] || null);
                    setRemoveAvatar(false);
                  }}
                />
              </label>
              {(profile.avatar || avatarFile) && !removeAvatar && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAvatarFile(null);
                    setRemoveAvatar(true);
                  }}
                >
                  Remove photo
                </Button>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Display name"
              required
              maxLength={80}
              value={editForm.name || ''}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
            <Input
              label="Username"
              required
              maxLength={30}
              value={editForm.username || ''}
              onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
            />
          </div>

          <Input
            label="Headline"
            maxLength={120}
            value={editForm.headline || ''}
            onChange={(e) => setEditForm({ ...editForm, headline: e.target.value })}
            placeholder="Role, focus, or short intro"
          />

          <div>
            <Textarea
              label="Bio"
              rows={3}
              maxLength={400}
              value={editForm.bio || ''}
              onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
              placeholder="Write a short bio"
            />
            <div className="text-[11px] text-[var(--color-text-secondary)] text-right mt-1">
              {(editForm.bio || '').length}/400
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Location"
              maxLength={80}
              value={editForm.location || ''}
              onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
              placeholder="City, Country"
            />
            <Input
              label="Organization"
              maxLength={100}
              value={editForm.organization || ''}
              onChange={(e) => setEditForm({ ...editForm, organization: e.target.value })}
              placeholder="Company or school"
            />
          </div>

          <Input
            label="Website"
            maxLength={160}
            value={editForm.website || ''}
            onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
            placeholder="example.com"
          />

          <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-4">
            <div>
              <div className="text-[14px] font-medium text-[var(--color-text)]">
                Private account
              </div>
              <div className="text-[12px] text-[var(--color-text-secondary)]">
                Only approved connections can see your posts and connections.
              </div>
            </div>
            <Switch
              checked={Boolean(editForm.isPrivate)}
              onChange={(checked) => setEditForm({ ...editForm, isPrivate: checked })}
              label="Private account"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
