import { io } from 'socket.io-client';
import { backendOrigin } from './backendOrigin';

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(backendOrigin || undefined, {
      autoConnect: false,
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}

export function connectSocket() {
  const socket = getSocket();
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
}
