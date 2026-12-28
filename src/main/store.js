import fs from 'node:fs';
import path from 'node:path';
import { migrate, sanitizeSettings } from '../shared/config.js';

/** Settings kept in one JSON file; writes are batched and atomic. */
export class Store {
  #timer = null;

  constructor(file, isMac) {
    this.file = file;
    this.isMac = isMac;
    let raw = {};
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.error('Settings could not be read, using defaults:', err.message);
        try { fs.copyFileSync(file, `${file}.bad`); } catch { /* best effort */ }
      }
    }
    this.data = sanitizeSettings(migrate(raw, isMac), isMac);
  }

  /** Merge a patch one level deep: { fade: { delay: 3 } } keeps other fade keys. */
  update(patch) {
    const next = { ...this.data };
    for (const [key, value] of Object.entries(patch ?? {})) {
      const nested = value && typeof value === 'object' && !Array.isArray(value);
      next[key] = nested ? { ...next[key], ...value } : value;
    }
    this.data = sanitizeSettings(next, this.isMac);
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    clearTimeout(this.#timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data, null, 2));
      fs.renameSync(`${this.file}.tmp`, this.file);
    } catch (err) {
      console.error('Settings could not be saved:', err.message);
    }
  }
}
