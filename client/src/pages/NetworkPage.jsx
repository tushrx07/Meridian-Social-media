import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostLightbox from '../components/PostLightbox';
import SmoothImage from '../components/SmoothImage';

export default function NetworkPage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [posts, setPosts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/posts?filter=all'), api.get('/users/suggested')])
      .then(([postRes, sugRes]) => {
        setPosts(postRes.data.posts || []);
        setSavedIds(postRes.data.savedIds || []);
        setSuggested(sugRes.data.users || []);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleFollow(id) {
    const prev = suggested;
    const person = suggested.find((u) => u._id === id);
    setSuggested((list) => list.filter((u) => u._id !== id));
    showToast(`Follow request sent to ${person?.username || 'user'}`);
    try {
      await api.post(`/users/${id}/connect`);
      await refreshUser();
    } catch {
      setSuggested(prev);
      showToast('Could not follow user', 'error');
    }
  }

  async function handleToggleSave(postId) {
    const alreadySaved = savedIds.includes(postId);
    const prev = savedIds;
    setSavedIds(alreadySaved ? savedIds.filter((id) => id !== postId) : [...savedIds, postId]);
    showToast(alreadySaved ? 'Removed from saved' : 'Saved post');
    try {
      const { data } = await api.post(`/posts/${postId}/save`);
      setSavedIds(data.savedIds || []);
    } catch {
      setSavedIds(prev);
      showToast('Could not update saved posts', 'error');
    }
  }

  return (
    <div className="max-w-[935px] mx-auto px-4 py-7 space-y-8">
      {/* Discover People Strip */}
      {suggested.length > 0 && (
        <section>
          <h2 className="text-sm font-bold text-ig-muted dark:text-ig-darkMuted mb-3">
            Discover people
          </h2>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {suggested.map((person) => (
              <div
                key={person._id}
                className="w-44 shrink-0 rounded-xl border border-ig-border dark:border-ig-darkBorder bg-white dark:bg-[#121212] p-4 flex flex-col items-center text-center transition-transform duration-150 hover:-translate-y-0.5"
              >
                <Link to={`/profile/${person.username}`}>
                  <Avatar user={person} size="lg" ring />
                </Link>
                <Link
                  to={`/profile/${person.username}`}
                  className="text-sm font-semibold mt-2.5 truncate w-full"
                >
                  {person.username}
                </Link>
                <div className="text-xs text-ig-muted truncate w-full mb-3">{person.name}</div>
                <button
                  onClick={() => handleFollow(person._id)}
                  className="ig-btn-blue w-full py-1.5 text-xs"
                >
                  Follow
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Instagram 3-Column Square Explore Grid */}
      <section>
        {loading ? (
          <div className="grid grid-cols-3 gap-1">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-square shimmer-bg" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {posts.map((post) => (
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
                    <p className="text-white text-xs sm:text-sm line-clamp-4 leading-snug">
                      {post.content}
                    </p>
                  </div>
                )}

                {/* Hover Overlay */}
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
      </section>

      <PostLightbox
        post={selectedPost}
        isSaved={selectedPost ? savedIds.includes(selectedPost._id) : false}
        onToggleSave={handleToggleSave}
        onClose={() => setSelectedPost(null)}
        onUpdated={(updated) => {
          setSelectedPost(updated);
          setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
        }}
      />
    </div>
  );
}
