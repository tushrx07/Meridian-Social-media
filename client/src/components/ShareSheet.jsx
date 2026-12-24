import { useState } from 'react';
import { Link2, Share2, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { Button, Modal } from './ui';

export default function ShareSheet({ post, open, onClose }) {
  const { user } = useAuth();
  const { openChatWithUser, sendMessage } = useSocket();
  const { showToast } = useToast();
  const [sendingTo, setSendingTo] = useState(null);

  if (!post) return null;

  const shareUrl = `${window.location.origin}/p/${post._id}`;
  const shareText = post.content ? post.content.slice(0, 120) : `Post by @${post.author?.username}`;
  const contacts = user?.connections || [];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link copied');
      onClose?.();
    } catch {
      showToast("Couldn't copy link.", 'error');
    }
  }

  async function handleNativeShare() {
    if (!navigator.share) return;
    try {
      await navigator.share({ title: `Meridian`, text: shareText, url: shareUrl });
      onClose?.();
    } catch {
      // User cancelled share dialog
    }
  }

  async function handleSendDM(peer) {
    setSendingTo(peer._id);
    try {
      const conv = await openChatWithUser(peer._id);
      await sendMessage(conv._id, `${shareText}\n${shareUrl}`);
      showToast(`Sent to ${peer.username}`);
      onClose?.();
    } catch {
      showToast("Couldn't send message. Try again.", 'error');
    } finally {
      setSendingTo(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Share" size="sm">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            <Link2 className="w-4 h-4" /> Copy link
          </Button>
          {typeof navigator !== 'undefined' && navigator.share && (
            <Button variant="secondary" size="sm" onClick={handleNativeShare}>
              <Share2 className="w-4 h-4" /> Share via
            </Button>
          )}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center h-8 px-3 rounded-[8px] text-[13px] font-medium bg-[var(--color-bg-hover)] text-[var(--color-text)] hover:bg-[var(--color-border)] transition-colors"
          >
            WhatsApp
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center h-8 px-3 rounded-[8px] text-[13px] font-medium bg-[var(--color-bg-hover)] text-[var(--color-text)] hover:bg-[var(--color-border)] transition-colors"
          >
            X
          </a>
        </div>

        <div className="border-t border-[var(--color-border)] pt-3 space-y-2">
          <div className="text-[13px] font-medium text-[var(--color-text-secondary)]">
            Send in message
          </div>
          {contacts.length === 0 ? (
            <p className="text-[13px] text-[var(--color-text-secondary)] py-3">
              Connect with people to send posts directly.
            </p>
          ) : (
            <div className="space-y-1 max-h-56 overflow-y-auto scroll-contain">
              {contacts.map((peer) => (
                <div
                  key={peer._id}
                  className="flex items-center justify-between gap-3 py-1.5 px-1 rounded-[8px] hover:bg-[var(--color-bg-hover)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar user={peer} size="sm" />
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium truncate">{peer.username}</div>
                      <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                        {peer.name}
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={sendingTo === peer._id}
                    onClick={() => handleSendDM(peer)}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingTo === peer._id ? 'Sending' : 'Send'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
