import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { apiClient } from '@/lib/api/client';

interface AuthResponse {
  token: string;
  user: { id: string; email: string; username: string };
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
      router.push('/play');
    } catch (e: any) {
      setError(e.message ?? 'Login failed');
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
      router.push('/play');
    } catch (e: any) {
      setError(e.message ?? 'Registration failed');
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
