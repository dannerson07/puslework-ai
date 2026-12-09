import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Bell, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSocket } from '@/lib/socket';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/activityService';

function getNotificationHref(item) {
  if (item.targetTask?._id) return `/tasks/${item.targetTask._id}`;
  if (item.targetProject?._id) return `/projects/${item.targetProject._id}`;
  if (item.targetTeam?._id) return `/teams/${item.targetTeam._id}`;
  if (item.targetUser?._id && item.category === 'admin') return '/users';
  return null;
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NotificationsBell({ user }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [liveBanner, setLiveBanner] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!user?._id) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    listNotifications({ limit: 25 }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setNotifications(data.notifications ?? []);
          setUnreadCount(data.unreadCount ?? 0);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [user?._id]);

  useEffect(() => {
    if (!user?._id) return;
    const socket = getSocket();

    function handleIncoming(incoming) {
      if (!incoming?._id) return;
      setNotifications((prev) => {
        if (prev.some((item) => item._id === incoming._id)) {
          return prev;
        }
        setUnreadCount((count) => count + 1);
        setLiveBanner(incoming);
        return [{ ...incoming, isRead: false }, ...prev].slice(0, 30);
      });
    }

    socket.on('notification:new', handleIncoming);
    return () => {
      socket.off('notification:new', handleIncoming);
    };
  }, [user?._id]);

  useEffect(() => {
    if (!liveBanner) return;
    const timer = setTimeout(() => setLiveBanner(null), 5000);
    return () => clearTimeout(timer);
  }, [liveBanner]);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  async function handleReadOne(item) {
    if (item.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await markNotificationRead(item._id);
    } catch {
      // Best-effort sync
    }
  }

  async function handleReadAll() {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      // Best-effort sync
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative h-10 px-3"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell className="size-4" />
        <span className="hidden sm:inline">Notifications</span>
        {unreadCount > 0 && (
          <span
            data-testid="unread-badge"
            className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--brand-accent)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {liveBanner && !open && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border bg-card p-3.5 shadow-lg"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-accent)]">
            New {liveBanner.category} notification
          </p>
          <p className="mt-1 text-sm text-foreground">{liveBanner.message}</p>
        </div>
      )}

      {open && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-border bg-card shadow-lg sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleReadAll}
                className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4"
              >
                <CheckCheck className="size-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                Loading notifications…
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                You have no notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((item) => {
                  const href = getNotificationHref(item);
                  return (
                    <li
                      key={item._id}
                      className={`px-4 py-3 text-sm transition-colors ${
                        item.isRead ? 'bg-card' : 'bg-muted/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {!item.isRead && (
                              <span
                                aria-label="Unread"
                                className="size-2 shrink-0 rounded-full bg-[var(--brand-accent)]"
                              />
                            )}
                            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                              {item.category}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              · {formatTime(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 wrap-break-word text-foreground">{item.message}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                            {href && (
                              <Link
                                to={href}
                                onClick={() => {
                                  handleReadOne(item);
                                  setOpen(false);
                                }}
                                className="font-medium underline underline-offset-4"
                              >
                                Open
                              </Link>
                            )}
                            {!item.isRead && (
                              <button
                                type="button"
                                onClick={() => handleReadOne(item)}
                                className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
