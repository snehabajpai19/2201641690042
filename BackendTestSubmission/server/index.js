import express from 'express';
import { logger, audit } from '../../LoggingMiddleware/logger.js';
import { Log } from '../../LoggingMiddleware/apiLogger.js';
import { generateCode, isValidUrl, minutesFromNow, toIso, getClientIp, coarseGeo } from './utils.js';
import { saveUrl, isCodeTaken, getUrlByCode, addClick, getStats } from './storage.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(logger());
app.use((req, res, next) => {
  res.setHeader('X-Powered-By', 'url-shortener');
  next();
});

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

function buildShortLink(req, code) {
  const host = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
  return `${host}/${code}`;
}

 
app.post('/shorturls', (req, res) => {
  const now = new Date();
  const maxBatch = 5;

  const makeOne = (item) => {
    const errors = [];
    const url = (item.url || '').trim();
    if (!isValidUrl(url)) errors.push('invalid url');

    let validity = parseInt(item.validityMinutes ?? 30, 10);
    if (Number.isNaN(validity) || validity <= 0) validity = 30;
    let code = (item.shortcode || '').trim();
    if (code && !/^[a-zA-Z0-9_-]{3,32}$/.test(code)) errors.push('invalid shortcode');
    if (!code) {
      do { code = generateCode(6); } while (isCodeTaken(code));
    } else if (isCodeTaken(code)) {
      errors.push('shortcode already exists');
    }

    if (errors.length) return { ok: false, errors };

    const record = {
      code,
      url,
      createdAt: toIso(now),
      expiry: toIso(minutesFromNow(validity)),
      clicks: 0,
    };
    saveUrl(record);
    audit('shorturl.created', { code, url });
    Log('backend','info','route',`shorturl created: ${code}`);
    return {
      ok: true,
      data: {
        code,
        shortLink: buildShortLink(req, code),
        expiry: record.expiry,
      },
    };
  };

  if (Array.isArray(req.body?.items)) {
    if (req.body.items.length === 0 || req.body.items.length > maxBatch) {
      return res.status(400).json({ message: `items must be 1-${maxBatch}` });
    }
    const results = req.body.items.map(makeOne);
    const errors = results.filter(r => !r.ok).map((r, i) => ({ index: i, errors: r.errors }));
    if (errors.length) return res.status(400).json({ message: 'validation failed', errors });
    return res.status(201).json({ items: results.map(r => r.data) });
  }

  const result = makeOne(req.body || {});
  if (!result.ok) return res.status(400).json({ message: 'validation failed', errors: result.errors });
  return res.status(201).json(result.data);
});

 
app.get('/shorturls/:code', (req, res) => {
  const code = req.params.code;
  const stats = getStats(code);
  if (!stats) return res.status(404).json({ message: 'shortcode not found' });
  return res.json({
    code,
    originalUrl: stats.url.url,
    createdAt: stats.url.createdAt,
    expiry: stats.url.expiry,
    totalClicks: stats.clicks.length,
    clicks: stats.clicks.map(c => ({ timestamp: c.timestamp, source: c.referrer, location: c.location })),
  });
});

 
app.get('/:code', (req, res, next) => {
  const code = req.params.code;
  const entry = getUrlByCode(code);
  if (!entry) return next();
  if (new Date(entry.expiry).getTime() < Date.now()) {
    Log('backend','warn','route',`expired link: ${code}`);
    return res.status(410).json({ message: 'link expired' });
  }
  const ip = getClientIp(req);
  const click = {
    code,
    timestamp: new Date().toISOString(),
    referrer: req.headers.referer || 'direct',
    ip,
    location: coarseGeo(ip),
  };
  addClick(click);
  audit('shorturl.clicked', { code, ip });
  Log('backend','info','route',`shorturl clicked: ${code}`);
  return res.redirect(entry.url);
});

 
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  audit('server.start', { port: PORT });
  Log('backend','info','route',`server listening on ${PORT}`);
});
