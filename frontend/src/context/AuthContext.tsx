import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  apiRequest,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../api/client';
import { AuthResponse, User } from '../types';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  adminCode?: string;
}

interface LoginPayload {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<User | null>(() => readStoredUser());

  const persistSession = useCallback((auth: AuthResponse) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(auth.user));
    setToken(auth.token);
    setUser(auth.user);
  }, []);

  const login = useCallback(
    async (payload: LoginPayload): Promise<User> => {
      const data = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: payload,
        skipAuth: true,
      });
      persistSession(data);
      return data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      const body = {
        name: payload.name,
        email: payload.email,
        password: payload.password,
        ...(payload.adminCode?.trim()
          ? { adminCode: payload.adminCode.trim() }
          : {}),
      };
      const data = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body,
        skipAuth: true,
      });
      persistSession(data);
      return data.user;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
