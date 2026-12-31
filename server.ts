import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  askBudgetBloomAI,
  extractApiError,
  generateMonthlyAIReport,
  sanitizeSnapshot,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/ai/ask', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      if (!question || question.length > 1000) {
        res.status(400).json({ error: 'Please enter a short question (1 to 1000 characters).' });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const history: Array<{ role: 'user' | 'assistant'; text: string }> = rawHistory
        .slice(-6)
        .filter((item): item is { role: 'user' | 'assistant'; text: string } => {
          if (!item || typeof item !== 'object') return false;
          const m = item as Record<string, unknown>;
          return (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string';
        })
        .map((m) => ({ role: m.role, text: m.text.slice(0, 600) }));

      const snapshot = sanitizeSnapshot(body.snapshot);
      const reply = await askBudgetBloomAI({ question, snapshot, history });
      res.json({ reply });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/monthly-report', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const snapshot = sanitizeSnapshot(body.snapshot);
      const report = await generateMonthlyAIReport(snapshot);
      res.json({ report });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Unknown API routes return clean 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isHmrDisabled = process.env.DISABLE_HMR === 'true';

  if (!isProd) {
    if (isHmrDisabled) {
      // Vite 8 injects /@vite/client in middleware mode and connects to ws://:24678
      // even when hmr is false. Serve a WebSocket-free shim with working style/context exports.
      const disabledViteClient = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
const noop = () => {};
function createHotContext() {
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    decline: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
class ErrorOverlay extends (globalThis.HTMLElement || class {}) {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`.trimStart();

      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(disabledViteClient);
      });
    }

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        ...(isHmrDisabled ? { hmr: false, ws: false, watch: null } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`BudgetBloom server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BudgetBloom server:', err);
  process.exit(1);
});
