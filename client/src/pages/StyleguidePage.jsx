import { useState } from 'react';
import { Grid, Bookmark, Compass, MessageSquare, Sun, Moon, Monitor, MoreHorizontal } from 'lucide-react';
import {
  Button,
  IconButton,
  BrandMark,
  VerifiedBadge,
  Input,
  Textarea,
  Select,
  Switch,
  Checkbox,
  Tabs,
  Modal,
  DropdownMenu,
  Badge,
  Tooltip,
  EmptyState,
  ErrorState,
  FeedSkeleton,
} from '../components/ui';
import Avatar from '../components/Avatar';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export default function StyleguidePage() {
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();
  const [tab, setTab] = useState('posts');
  const [switched, setSwitched] = useState(true);
  const [checked, setChecked] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const sampleUser = { name: 'Tushar Singh', username: 'tushar' };

  return (
    <div className="max-w-[820px] mx-auto px-4 py-8 space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--color-border)]">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">Design system</h1>
          <p className="text-[14px] text-[var(--color-text-secondary)]">
            Dev-only reference for Meridian tokens and base components.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={preference === 'system' ? 'primary' : 'secondary'}
            onClick={() => setPreference('system')}
          >
            <Monitor className="w-4 h-4" /> System
          </Button>
          <Button
            size="sm"
            variant={preference === 'light' ? 'primary' : 'secondary'}
            onClick={() => setPreference('light')}
          >
            <Sun className="w-4 h-4" /> Light
          </Button>
          <Button
            size="sm"
            variant={preference === 'dark' ? 'primary' : 'secondary'}
            onClick={() => setPreference('dark')}
          >
            <Moon className="w-4 h-4" /> Dark
          </Button>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold">Brand and badges</h2>
        <div className="flex flex-wrap items-center gap-6">
          <BrandMark />
          <BrandMark compact />
          <div className="flex items-center gap-1.5 text-[14px] font-semibold">
            <span>tushar</span>
            <VerifiedBadge />
          </div>
          <Badge>Neutral</Badge>
          <Badge tone="accent">Accent</Badge>
          <Badge tone="success">Active</Badge>
          <Badge tone="danger">3</Badge>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold">Buttons and tooltips</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Follow</Button>
          <Button variant="secondary">Following</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Delete</Button>
          <Button size="sm" variant="primary">
            Small
          </Button>
          <Button disabled>Disabled</Button>
          <Tooltip text="More options">
            <IconButton label="More options">
              <MoreHorizontal className="w-5 h-5" />
            </IconButton>
          </Tooltip>
          <DropdownMenu
            trigger={<Button variant="secondary">Menu</Button>}
            items={[
              { label: 'Copy link', onSelect: () => showToast('Link copied') },
              {
                label: 'Remove item',
                danger: true,
                onSelect: () =>
                  showToast('Item removed', {
                    actionLabel: 'Undo',
                    onAction: () => showToast('Restored'),
                  }),
              },
            ]}
          />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold">Avatars and story rings</h2>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar user={sampleUser} size="sm" />
          <Avatar user={sampleUser} size="md" online />
          <Avatar user={sampleUser} size="story" ringState="unseen" />
          <Avatar user={sampleUser} size="story" ringState="seen" />
          <Avatar user={sampleUser} size="story" ringState="close" />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold">Form controls</h2>
        <div className="grid sm:grid-cols-2 gap-4 max-w-2xl">
          <Input label="Username" placeholder="tushar" hint="Letters, numbers, dots, underscores." />
          <Input label="Email" placeholder="name@example.com" error="Enter a valid email address." />
          <div className="sm:col-span-2">
            <Textarea label="Bio" placeholder="Write a short bio" />
          </div>
          <Select label="Account visibility" defaultValue="public">
            <option value="public">Public</option>
            <option value="private">Private</option>
          </Select>
          <div className="space-y-3 pt-2">
            <Switch
              checked={switched}
              onChange={setSwitched}
              label="Activity status"
              description="Show when you are active."
            />
            <Checkbox
              id="demo-check"
              checked={checked}
              onChange={setChecked}
              label="Hide like counts"
            />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold">Tabs and modal</h2>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          layoutId="styleguide-tabs"
          items={[
            { key: 'posts', label: 'Posts', icon: Grid },
            { key: 'saved', label: 'Saved', icon: Bookmark },
          ]}
        />
        <Button variant="secondary" onClick={() => setModalOpen(true)}>
          Open modal / sheet
        </Button>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Delete post"
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setModalOpen(false);
                  showToast('Post deleted', {
                    actionLabel: 'Undo',
                    onAction: () => showToast('Post restored'),
                  });
                }}
              >
                Delete
              </Button>
            </>
          }
        >
          <p className="text-[14px] text-[var(--color-text-secondary)]">
            Delete this post? This can&apos;t be undone.
          </p>
        </Modal>
      </section>

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold">States</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="border border-[var(--color-border)] rounded-[8px]">
            <EmptyState
              icon={Compass}
              title="No posts yet"
              description="Follow people to see their posts here."
              action={<Button size="sm">Find people</Button>}
            />
          </div>
          <div className="border border-[var(--color-border)] rounded-[8px]">
            <ErrorState onRetry={() => showToast('Retrying')} />
          </div>
        </div>
        <div className="border border-[var(--color-border)] rounded-[8px] p-4 max-w-md">
          <FeedSkeleton />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">Toasts</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => showToast('Link copied')}
          >
            <MessageSquare className="w-4 h-4" /> Default toast
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              showToast('Unfollowed account', {
                actionLabel: 'Undo',
                onAction: () => showToast('Following again'),
              })
            }
          >
            Undo toast
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => showToast("Couldn't upload photo. Try again.", 'error')}
          >
            Error toast
          </Button>
        </div>
      </section>
    </div>
  );
}
