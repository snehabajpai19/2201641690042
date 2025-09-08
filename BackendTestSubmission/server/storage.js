import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '..', 'data');
const dbFile = path.join(dataDir, 'db.json');

function init() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbFile)) {
    const initial = { urls: [], clicks: [] };
    fs.writeFileSync(dbFile, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readDb() {
  init();
  const raw = fs.readFileSync(dbFile, 'utf8');
  return JSON.parse(raw);
}

function writeDb(db) {
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), 'utf8');
}

export function saveUrl(record) {
  const db = readDb();
  db.urls.push(record);
  writeDb(db);
}

export function updateUrl(code, patch) {
  const db = readDb();
  const idx = db.urls.findIndex(u => u.code === code);
  if (idx >= 0) {
    db.urls[idx] = { ...db.urls[idx], ...patch };
    writeDb(db);
  }
}

export function getUrlByCode(code) {
  const db = readDb();
  return db.urls.find(u => u.code === code) || null;
}

export function isCodeTaken(code) {
  const db = readDb();
  return db.urls.some(u => u.code === code);
}

export function addClick(click) {
  const db = readDb();
  db.clicks.push(click);
  writeDb(db);
}

export function getStats(code) {
  const db = readDb();
  const url = db.urls.find(u => u.code === code);
  if (!url) return null;
  const clicks = db.clicks.filter(c => c.code === code);
  return { url, clicks };
}
