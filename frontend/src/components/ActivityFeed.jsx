import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Activity as ActivityIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getSocket } from '@/lib/socket';
import { listActivities } from '@/services/activityService';

const categoryTabs = [
  { value: '', label: 'All' },
  { value: 'admin', label: 'Admin' },
  { value: 'team', label: 'Team' },
  { value: 'project', label: 'Project' },
  { value: 'task', label: 'Task' },
  { value: 'comment', label: 'Comments' },
];

function getTargetLink(item) {
  if (item.targetTask?._id) return { to: `/tasks/${item.targetTask._id}`, label: 'View task' };
  if (item.targetProject?._id) return { to: `/projects/${item.targetProject._id}`, label: 'View project' };
  if (item.targetTeam?._id) return { to: `/teams/${item.targetTeam._id}`, label: 'View team' };
  return null;
}

function formatTimestamp(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ActivityFeed({ onLiveActivity }) {
  const [category, setCategory] = useState('');
  const [activities, setActivities] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    listActivities({ ...(category ? { category } : {}), limit: 25 }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setActivities(data.activities ?? []);
          setStatus('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [category]);

  useEffect(() => {
    const socket = getSocket();

    function handleActivity(incoming) {
      if (!incoming?._id) return;
      if (onLiveActivity) onLiveActivity(incoming);
      if (category && incoming.category !== category) return;
      setActivities((prev) => {
        if (prev.some((item) => item._id === incoming._id)) return prev;
        return [incoming, ...prev].slice(0, 25);
      });
    }

    socket.on('activity:new', handleActivity);
    return () => {
      socket.off('activity:new', handleActivity);
    };
  }, [category, onLiveActivity]);

  return (
    <Card className="rounded-xl border border-border py-5 ring-0">
      <CardHeader className="flex flex-col gap-3 px-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ActivityIcon className="size-5 text-[var(--brand-accent)]" />
          <CardTitle>
            <h2 className="text-lg font-semibold">Live Activity Feed</h2>
          </CardTitle>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter activities">
          {categoryTabs.map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              role="tab"
              aria-selected={category === tab.value}
              onClick={() => setCategory(tab.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                category === tab.value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="px-6">
        {status === 'loading' && (
          <p role="status" className="text-sm text-muted-foreground">Loading activity feed…</p>
        )}
        {status === 'error' && (
          <p role="alert" className="text-sm text-destructive">Couldn’t load recent activity.</p>
        )}
        {status === 'ready' && activities.length === 0 && (
          <p className="text-sm text-muted-foreground">No recent activities to display yet.</p>
        )}
        {status === 'ready' && activities.length > 0 && (
          <ul className="divide-y divide-border">
            {activities.map((item) => {
              const target = getTargetLink(item);
              return (
                <li key={item._id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium capitalize text-secondary-foreground">
                        {item.category}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 wrap-break-word text-foreground">{item.message}</p>
                  </div>
                  {target && (
                    <Link to={target.to} className="shrink-0 text-xs font-medium underline underline-offset-4">
                      {target.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
