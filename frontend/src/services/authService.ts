const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(
  /\/+$/,
  ''
);

interface LoginResponse {
  success: boolean;
  message?: string;
  token?: string;
}

const TOKEN_KEY = 'mawaqit_admin_token';

export function getAuthToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function logout(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  const token = getAuthToken();

  if (!token) return false;

  try {
    const payload = token.split('.')[1];

    if (!payload) return false;

    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');

    const decoded = JSON.parse(atob(normalized));

    if (typeof decoded.exp !== 'number' || decoded.exp * 1000 <= Date.now()) {
      logout();
      return false;
    }

    return true;
  } catch {
    logout();
    return false;
  }
}

export async function login(username: string, password: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  const result = (await response.json()) as LoginResponse;

  if (!response.ok || !result.success || !result.token) {
    throw new Error(result.message || 'Login gagal');
  }

  sessionStorage.setItem(TOKEN_KEY, result.token);
}
