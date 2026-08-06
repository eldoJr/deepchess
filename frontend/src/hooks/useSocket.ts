import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    socketRef.current = io(process.env.NEXT_PUBLIC_WS_URL!, { withCredentials: true });
    return () => { socketRef.current?.disconnect(); };
  }, []);

  return socketRef;
}
