import { useEffect, useState } from 'react';
import { listUsers } from '@/services/userService';

export default function useUsers(load = listUsers) {
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      try {
        const data = await load(controller.signal);

        if (!controller.signal.aborted) {
          setUsers(data);
          setStatus('ready');
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus('error');
        }
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [load]);

  function addUser(user) {
    setUsers((current) => [...current, user]);
  }

  function replaceUser(saved) {
    setUsers((current) => current.map((user) => user._id === saved._id ? saved : user));
  }

  function removeUser(id) {
    setUsers((current) => current.filter((user) => user._id !== id));
  }

  return { users, status, addUser, replaceUser, removeUser };
}
