// api.js — the one place that talks to the Express API (Express API ile konuşan tek yer)
import { getLang, translate } from './i18n/locale.js';

// An error from the API with its HTTP status and the list of problems it sent
// (API'den gelen hata: HTTP durum kodu ve gönderdiği hata listesiyle)
export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Sends a request to /api…, turns the JSON answer into an object and throws ApiError when it failed.
// The Vite proxy passes /api on to the server, so the login cookie is sent automatically.
// (/api… adresine istek gönderir, JSON cevabı nesneye çevirir, başarısızsa ApiError fırlatır.
//  Vite proxy'si /api'yi server'a aktarır; giriş cookie'si kendiliğinden gönderilir.)
export async function api(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin', // send the login cookie (giriş cookie'sini gönder)
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, translate(getLang(), 'api.offline'));
  }

  if (response.status === 204) return null; // no content, e.g. after logout (içerik yok, örn. çıkıştan sonra)
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? `Request failed (${response.status})`, data?.details ?? []);
  }
  return data;
}
