import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';

interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string, fullName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  loading: true,
  login: async () => {},
  register: async () => {},
  logout: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const stored = await AsyncStorage.getItem('ridee_token');
      if (stored) {
        api.setToken(stored);
        const me = await api.getMe();
        setUser(me);
        setToken(stored);
      }
    } catch {
      await AsyncStorage.removeItem('ridee_token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    api.setToken(res.token);
    setToken(res.token);
    setUser(res.user);
    await AsyncStorage.setItem('ridee_token', res.token);
  };

  const register = async (username: string, email: string, password: string, fullName: string) => {
    const res = await api.register({ username, email, password, full_name: fullName });
    api.setToken(res.token);
    setToken(res.token);
    setUser(res.user);
    await AsyncStorage.setItem('ridee_token', res.token);
  };

  const logout = async () => {
    api.setToken(null);
    setToken(null);
    setUser(null);
    await AsyncStorage.removeItem('ridee_token');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
