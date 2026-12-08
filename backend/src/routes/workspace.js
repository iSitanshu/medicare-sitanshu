const express = require('express');

const collections = ['appointments', 'doctors', 'pharmacies', 'medicines', 'prescriptions', 'labs', 'departments'];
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
    try { res.json(await store.read()); }
    catch (error) { next(error); }
  });

  router.put('/workspace', async (req, res, next) => {
    if (!isWorkspace(req.body)) return res.status(400).json({ error: 'Invalid workspace payload' });
    try { res.json({ saved: true, storage: await store.write(req.body) }); }
    catch (error) { next(error); }
  });

  return router;
}

module.exports = { createWorkspaceRouter };
