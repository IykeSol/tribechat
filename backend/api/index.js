// Vercel serverless entry — re-exports the configured Express app.
// app.listen() is skipped when process.env.VERCEL is set (see src/server.js).
import app from '../src/server.js';

export default app;
