import { useCallback, useEffect, useRef, useState } from 'react';
import type { DMState, PublicState } from '../types/combat';

export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'forbidden';

interface UseCombatSocketResult<T> {
  state: T | null;
  status: SocketStatus;
  remoteEnabled: boolean;
  setStateFromResponse: (next: T) => void;
  reconnect: () => void;
}

export function useCombatSocket<T extends PublicState | DMState>(
  role: 'player' | 'dm',
  pin?: string,
): UseCombatSocketResult<T> {
  const [state, setState] = useState<T | null>(null);
  const [status, setStatus] = useState<SocketStatus>('connecting');
  const [remoteEnabled, setRemoteEnabled] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const attemptRef = useRef(0);
  const unmountedRef = useRef(false);

  const reconnect = useCallback(() => {
    attemptRef.current = 0;
    setRetryTick((t) => t + 1);
  }, []);

  const setStateFromResponse = useCallback((next: T) => {
    setState((prev) => {
      if (prev && prev.version > next.version) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    unmountedRef.current = false;

    const clearTimer = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const connect = async () => {
      if (unmountedRef.current) return;
      clearTimer();

      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }

      setStatus(attemptRef.current === 0 ? 'connecting' : 'reconnecting');

      // Fetch snapshot over HTTP first so forbidden (403) is detected cleanly
      const apiUrl = role === 'dm' ? '/api/dm/state' : '/api/state';
      const headers: Record<string, string> = {};
      if (role === 'dm' && pin) {
        headers['X-DM-Pin'] = pin;
      }

      try {
        const res = await fetch(apiUrl, { headers, cache: 'no-store' });
        if (res.status === 403) {
          try {
            const body = await res.json();
            setRemoteEnabled(Boolean(body.remoteEnabled));
          } catch {
            setRemoteEnabled(false);
          }
          setStatus('forbidden');
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as T;
          if (!unmountedRef.current) {
            setState(data);
          }
        }
      } catch {
        // Proceed to WS attempt or schedule retry
      }

      if (unmountedRef.current) return;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const pinParam = role === 'dm' && pin ? `&pin=${encodeURIComponent(pin)}` : '';
      const wsUrl = `${proto}//${window.location.host}/ws?role=${role}${pinParam}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) return;
        attemptRef.current = 0;
        setStatus('connected');
      };

      ws.onmessage = (ev) => {
        if (unmountedRef.current) return;
        try {
          const msg = JSON.parse(ev.data) as { type: string; payload: T };
          if (msg.type === 'state' && msg.payload) {
            setState(msg.payload);
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        setStatus('reconnecting');
        attemptRef.current += 1;
        const delay = Math.min(5000, 1000 * Math.pow(1.4, Math.min(attemptRef.current, 6)));
        reconnectTimerRef.current = window.setTimeout(() => {
          void connect();
        }, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    void connect();

    return () => {
      unmountedRef.current = true;
      clearTimer();
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [role, pin, retryTick]);

  return { state, status, remoteEnabled, setStateFromResponse, reconnect };
}

export async function dmRequest<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {},
  pin?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (pin) {
    headers['X-DM-Pin'] = pin;
  }
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}
