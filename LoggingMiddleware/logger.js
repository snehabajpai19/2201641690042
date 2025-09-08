import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.resolve(__dirname, 'logs');
const logFile = path.join(logsDir, 'app.log');

function ensureLogFile() {
  if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });
  if (!fs.existsSync(logFile)) fs.writeFileSync(logFile, '', 'utf8');
}

export function logger() {
  ensureLogFile();
  return (req, res, next) => {
    const start = Date.now();
    const entry = {
      time: new Date().toISOString(),
      method: req.method,
      path: req.originalUrl,
      ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress,
      ua: req.headers['user-agent'] || '',
    };
    res.on('finish', () => {
      const duration = Date.now() - start;
      const line = JSON.stringify({ ...entry, status: res.statusCode, durationMs: duration });
      try {
        fs.appendFileSync(logFile, line + '\n');
      } catch {}
    });
    next();
  };
}

export function audit(message, payload = {}) {
  ensureLogFile();
  const line = JSON.stringify({
    time: new Date().toISOString(),
    type: 'audit',
    message,
    ...payload,
  });
  try {
    fs.appendFileSync(logFile, line + '\n');
  } catch {}
}

