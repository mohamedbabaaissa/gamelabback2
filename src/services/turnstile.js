/**
 * Optional Cloudflare Turnstile check. Disabled (always passes) unless TURNSTILE_SECRET_KEY is set.
 * When enabled it fails closed: if the token is missing, invalid, or Cloudflare cannot be reached, the request is refused.
 */
export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

export async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set('remoteip', String(ip));
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(5000) });
    const result = await response.json();
    return result?.success === true;
  } catch {
    return false;
  }
}
