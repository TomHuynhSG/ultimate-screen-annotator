// Anonymous uploads to Imgur. Needs a free Client ID, which Imgur gives per application.
import { net } from 'electron';

const API = 'https://api.imgur.com/3/image';
export const REGISTER_URL = 'https://api.imgur.com/oauth2/addclient';

function explain(status, data) {
  const said = typeof data?.error === 'string' ? data.error : data?.error?.message;
  if (status === 401 || status === 403) return 'Imgur did not accept the Client ID. Check it and try again.';
  if (status === 413) return 'The picture is too large for Imgur.';
  if (status === 429) return 'Imgur is receiving too many uploads right now. Try again later.';
  return said ? `Imgur said: ${said}` : `Imgur could not take the picture (error ${status}).`;
}

async function request(url, clientId, options) {
  let response;
  try {
    response = await net.fetch(url, {
      ...options,
      headers: { Authorization: `Client-ID ${clientId}` },
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    throw new Error(err.name === 'TimeoutError'
      ? 'Imgur took too long to answer.' : 'Could not reach Imgur. Check your internet connection.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) throw new Error(explain(response.status, body?.data));
  return body.data;
}

/** Returns { page, image, deleteHash }. */
export async function uploadToImgur(png, clientId) {
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), 'screenshot.png');
  form.append('type', 'file');
  const data = await request(API, clientId, { method: 'POST', body: form });
  const image = String(data.link).replace(/^http:/, 'https:');
  // These get opened and copied, so accept nothing but Imgur's own addresses.
  if (!/^https:\/\/i\.imgur\.com\/[\w.]+$/.test(image) || !/^\w+$/.test(data.id)) {
    throw new Error('Imgur sent an answer the app did not understand.');
  }
  return { page: `https://imgur.com/${data.id}`, image, deleteHash: String(data.deletehash) };
}

export const deleteFromImgur = (deleteHash, clientId) =>
  request(`${API}/${encodeURIComponent(deleteHash)}`, clientId, { method: 'DELETE' });
