const crypto = require('node:crypto');

function encode(value) { return Buffer.from(JSON.stringify(value)).toString('base64url'); }
function signToken(user, secret, lifetime = 60 * 60 * 8) {
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ sub: user.id, email: user.email, role: user.role, name: user.name, iat: now, exp: now + lifetime });
  const unsigned = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', secret).update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
}
function verifyToken(token, secret) {
  const [header, payload, signature, extra] = String(token || '').split('.');
  if (!header || !payload || !signature || extra) throw new Error('Invalid token');
  const parsedHeader = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
  if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') throw new Error('Unsupported token');
  const expected = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error('Invalid token');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  if (!claims.sub || !claims.role || !claims.exp || claims.exp <= Math.floor(Date.now() / 1000)) throw new Error('Expired token');
  return claims;
}
function requireAuth(secret, store) {
  return async (req, res, next) => {
    try {
      const [scheme, token] = (req.get('authorization') || '').split(' ');
      if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Sign in to continue' });
      let claims;
      try { claims = verifyToken(token, secret); }
      catch { return res.status(401).json({ error: 'Your session is invalid or expired' }); }
      const account = await store.findUserById(claims.sub);
      if (!account || !account.active) return res.status(401).json({ error: 'Account is not available' });
      if (['doctor', 'pharmacist'].includes(account.role) && !account.verified) return res.status(403).json({ error: 'Your provider account is awaiting clinic approval' });
      req.user = { ...claims, id: account.id, email: account.email, name: account.name, role: account.role };
      next();
    } catch (error) { next(error); }
  };
}
function requireRole(...roles) {
  return (req, res, next) => roles.includes(req.user?.role) ? next() : res.status(403).json({ error: 'You do not have permission to perform this action' });
}
module.exports = { signToken, verifyToken, requireAuth, requireRole };
