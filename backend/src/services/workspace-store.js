class WorkspaceStore {
  constructor(pool) {
    this.pool = pool;
    this.memoryWorkspace = null;
  }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query(`CREATE TABLE IF NOT EXISTS careloop_workspace (
      id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
  }

  async health() {
    if (this.pool) await this.pool.query('SELECT 1');
    return this.pool ? 'postgres' : 'memory';
  }

  async read() {
    if (!this.pool) return this.memoryWorkspace;
    const { rows } = await this.pool.query('SELECT data FROM careloop_workspace WHERE id = 1');
    return rows[0]?.data ?? null;
  }

  async write(workspace) {
    if (!this.pool) {
      this.memoryWorkspace = workspace;
      return 'memory';
    }
    await this.pool.query(`INSERT INTO careloop_workspace (id, data, updated_at) VALUES (1, $1::jsonb, now())
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [JSON.stringify(workspace)]);
    return 'postgres';
  }
}

module.exports = { WorkspaceStore };
