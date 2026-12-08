const express = require('express');

const collections = ['appointments', 'doctors', 'pharmacies', 'medicines', 'prescriptions', 'labs', 'departments', 'availability'];
function isWorkspace(value) {
  return value && typeof value === 'object' && collections.every(key => Array.isArray(value[key]));
}
function createWorkspaceRouter(store) {
  const router = express.Router();

  router.get('/health', async (_req, res, next) => {
    try { res.json({ status: 'ok', storage: await store.health() }); }
    catch (error) { next(error); }
  });

  router.get('/workspace', async (_req, res, next) => {
    try { res.json(await store.read(req.user)); }
    catch (error) { next(error); }
  });

  router.put('/workspace', async (req, res, next) => {
    if (!isWorkspace(req.body)) return res.status(400).json({ error: 'Invalid workspace payload' });
    try {
      const result = await store.write(req.body, req.user);
      if (result.error) return res.status(403).json({ error: result.error });
      res.json({ saved: true, storage: result.storage });
    } catch (error) { next(error); }
  });

  return router;
}

module.exports = { createWorkspaceRouter };
