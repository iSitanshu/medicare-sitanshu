const express = require('express');
const crypto = require('node:crypto');
const { signToken, requireAuth } = require('../middleware/auth');

function verifyPassword(password, encoded) {
  const [salt, expectedHex] = String(encoded || '').split(':');
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = crypto.scryptSync(String(password), salt, expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
function createAuthRouter(store, secret) {
  const router = express.Router();
  router.post('/login', async (req, res, next) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password || email.length > 254 || password.length > 256) return res.status(400).json({ error: 'Email and password are required' });
    try {
      const user = await store.findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash) || !user.active) return res.status(401).json({ error: 'Email or password is incorrect' });
      if (['doctor', 'pharmacist'].includes(user.role) && !user.verified) return res.status(403).json({ error: 'Your provider account is awaiting clinic approval' });
      const session = { id: user.id, email: user.email, name: user.name, role: user.role };
      res.json({ token: signToken(session, secret), user: session });
    } catch (error) { next(error); }
  });
  router.get('/me', requireAuth(secret, store), async (req, res) => {
    res.json({ id: req.user.id, email: req.user.email, name: req.user.name, role: req.user.role });
  });
  return router;
}
module.exports = { createAuthRouter };
