// Reads the phone app's settings from .env.expo at the repo's root (kept out of git; copy .env.expo.example to start it) into the
// environment, for builds and the dev server on your own computer. Values already set win, so builds on Expo's
// servers use the project's environment variables there instead. Loaded first by app.config.ts and metro.config.js.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', '..', '.env.expo');
if (fs.existsSync(file)) {
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[m[1]] === undefined && value !== '') process.env[m[1]] = value;
  }
}
