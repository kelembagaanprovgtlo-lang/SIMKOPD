import { auth } from './firebase.ts';

let inMemoryToken: string | null = null;

export function setSessionToken(token: string | null) {
  inMemoryToken = token;
}

export function getInMemoryToken(): string | null {
  return inMemoryToken;
}

async function resolveBearerToken(): Promise<string | null> {
  if (inMemoryToken) return inMemoryToken;
  await auth.authStateReady();
  if (auth.currentUser) {
    return auth.currentUser.getIdToken();
  }
  return null;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  requireAuthHeader = true,
): Promise<T> {
  const headers = new Headers(options.headers);

  if (requireAuthHeader) {
    const token = await resolveBearerToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Permintaan gagal (${res.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}

export function apiGet<T>(url: string, requireAuthHeader = true): Promise<T> {
  return apiRequest<T>(url, { method: 'GET' }, requireAuthHeader);
}

export function apiPost<T>(
  url: string,
  body: unknown,
  requireAuthHeader = true,
): Promise<T> {
  return apiRequest<T>(
    url,
    { method: 'POST', body: JSON.stringify(body) },
    requireAuthHeader,
  );
}

export function apiPut<T>(url: string, body: unknown): Promise<T> {
  return apiRequest<T>(url, { method: 'PUT', body: JSON.stringify(body) }, true);
}

export function apiDelete<T>(url: string): Promise<T> {
  return apiRequest<T>(url, { method: 'DELETE' }, true);
}

export async function apiUploadForm<T>(url: string, formData: FormData): Promise<T> {
  const token = await resolveBearerToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Gagal mengunggah berkas.');
  }
  return data as T;
}

export async function fetchProtectedFileBlobUrl(
  docId: number,
  download = false,
): Promise<{ url: string; mimeType: string }> {
  const token = await resolveBearerToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(
    `/api/bukti-dukung/${docId}/file${download ? '?download=1' : ''}`,
    { headers },
  );
  if (!res.ok) {
    throw new Error('Gagal mengunduh dokumen bukti dukung.');
  }
  const blob = await res.blob();
  return {
    url: URL.createObjectURL(blob),
    mimeType: res.headers.get('Content-Type') || blob.type,
  };
}
