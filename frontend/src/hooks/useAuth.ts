import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from '@/lib/api/client';

interface AuthResponse {
  token: string;
  user: { id: string; email: string; username: string };
}

/** Post-login destination from ?next=, restricted to same-site paths. */
function nextPath(): string {
  if (typeof window === 'undefined') return '/play';
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/play';
}

export function useAuth() {
  const { setAuth, clearAuth, user, token, isAuthenticated } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function login(email: string, password: string) {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.post<AuthResponse>('/auth/login', { email, password });
      setAuth(res.user, res.token);
      router.push(nextPath());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function register(email: string, password: string, username: string) {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.post<AuthResponse>('/auth/register', { email, password, username });
      setAuth(res.user, res.token);
      router.push(nextPath());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    clearAuth();
    router.push('/login');
  }

  return { login, register, logout, loading, error, user, token, isAuthenticated };
}
