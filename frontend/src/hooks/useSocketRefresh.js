import { useEffect, useRef } from 'react';
import { getSocket } from '@/lib/socket';

export default function useSocketRefresh(categories, onRefresh) {
  const callbackRef = useRef(onRefresh);
  callbackRef.current = onRefresh;
  const key = Array.isArray(categories) ? categories.join(',') : '';

  useEffect(() => {
    const allowed = key ? key.split(',') : null;
    const socket = getSocket();

    function handleEvent(payload) {
      if (allowed && payload?.category && !allowed.includes(payload.category)) {
        return;
      }
      callbackRef.current(payload);
    }

    socket.on('activity:new', handleEvent);
    socket.on('workspace:sync', handleEvent);
    return () => {
      socket.off('activity:new', handleEvent);
      socket.off('workspace:sync', handleEvent);
    };
  }, [key]);
}
