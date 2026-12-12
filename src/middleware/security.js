import crypto from 'node:crypto';
import { User, ActivityLog, Session } from '../models/index.js';

export const SESSION_COOKIE = 'gamelab_session';
const SESSION_DAYS = 7;

export const publicUser = (u) => { const o = u.toJSON ? u.toJSON() : { ...u }; delete o.passwordHash; return o; };

export const logActivity = async (actor, action, target = '', details = '') => {
  try {
    await ActivityLog.create({ actorId: actor?._id, actorName: actor?.name || 'Anonymous', actorRole: actor?.role || '—', action, target, details });
  } catch (e) {
    console.error('activity log failed', e.message);
  }
};

// ---- Sessions -------------------------------------------------------------------------------
// The cookie carries a random token (signed by cookie-parser). The database keeps only its SHA-256
// hash with an expiry, so a session can be revoked (logout, password change, disabled account).
export const sessionCookieOptions = () => ({
  httpOnly: true,
  signed: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.COOKIE_SAME_SITE || 'lax',
  maxAge: SESSION_DAYS * 864e5,
  path: '/',
});

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const currentTokenHash = (req) => {
  const token = req.signedCookies?.[SESSION_COOKIE];
  return typeof token === 'string' && token ? hashToken(token) : null;
};

/** Creates a new session (a new token on every login) and sets the cookie. */
export const startSession = async (req, res, user) => {
  const token = crypto.randomBytes(32).toString('base64url');
  await Session.create({
    tokenHash: hashToken(token),
    userId: user._id,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5),
    userAgent: String(req.get('user-agent') || '').slice(0, 200),
  });
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
};

export const clearSessionCookie = (res) => {
  const options = { ...sessionCookieOptions() };
  delete options.maxAge;
  res.clearCookie(SESSION_COOKIE, options);
};

/** Revoke every session of a user, optionally keeping the one that matches `exceptTokenHash`. */
export const endSessions = (userId, exceptTokenHash = null) =>
  Session.deleteMany({ userId, ...(exceptTokenHash ? { tokenHash: { $ne: exceptTokenHash } } : {}) });

export const endCurrentSession = async (req) => {
  const hash = currentTokenHash(req);
  if (hash) await Session.deleteOne({ tokenHash: hash });
};

const loadUserFromSession = async (req) => {
  const hash = currentTokenHash(req);
  if (!hash) return null;
  const session = await Session.findOne({ tokenHash: hash, expiresAt: { $gt: new Date() } }).lean();
  if (!session) return null;
  return User.findOne({ _id: session.userId, status: 'active' });
};

export const auth = async (req, res, next) => {
  try {
    const user = await loadUserFromSession(req);
    if (!user) {
      if (req.signedCookies?.[SESSION_COOKIE] !== undefined || req.cookies?.[SESSION_COOKIE]) clearSessionCookie(res);
      return res.status(401).json({ message: 'Sign in required.' });
    }
    req.user = user;
    next();
  } catch (e) { next(e); }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const user = await loadUserFromSession(req);
    if (user) req.user = user;
    next();
  } catch (e) { next(e); }
};

// ---- Authorization --------------------------------------------------------------------------
export const allowRoles = (...roles) => (req, res, next) => roles.includes(req.user?.role) ? next() : res.status(403).json({ message: 'You do not have access to this resource.' });
export const requirePermission = (permission) => (req, res, next) => {
  if (req.user?.role === 'admin' || (req.user?.role === 'employee' && req.user.permissions.includes(permission))) return next();
  return res.status(403).json({ message: 'Permission denied.' });
};
export const adminOnly = allowRoles('admin');

// ---- Input cleanup --------------------------------------------------------------------------
export const sanitize = (req, res, next) => {
  const clean = (x) => {
    if (Array.isArray(x)) return x.map(clean);
    if (x && typeof x === 'object') {
      const o = {};
      for (const [k, v] of Object.entries(x)) {
        if (k.startsWith('$') || k.includes('.')) continue;
        o[k] = clean(v);
      }
      return o;
    }
    return typeof x === 'string' ? x.trim() : x;
  };
  if (req.body) req.body = clean(req.body);
  // Query strings can carry operator objects too (?category[$ne]=x). Keep only plain strings.
  for (const [k, v] of Object.entries(req.query || {})) {
    if (typeof v !== 'string') delete req.query[k];
  }
  next();
};

export const errorHandler = (err, req, res, next) => {
  console.error('request failed', { name: err.name, code: err.code, status: err.status });
  if (res.headersSent) return next(err);
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(422).json({ message: 'Invalid input.' });
  if (err.code === 11000) return res.status(409).json({ message: 'A record with those details already exists.' });
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({ message: status < 500 ? 'Invalid request.' : 'Server error.' });
};
