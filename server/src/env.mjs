import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Load env from multiple candidate locations, without failing if missing.
// Priority: explicit process.env -> server/.env -> project/.env
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(path.join(__dirname, '..', '..'));
const serverDir = path.resolve(path.join(__dirname, '..'));

const candidatePaths = [
  path.join(serverDir, '.env'),
  path.join(projectRoot, '.env'),
];

for (const p of candidatePaths) {
  try {
    if (fs.existsSync(p)) {
      dotenv.config({ path: p, override: false });
    }
  } catch {
    // ignore
  }
}

export function requireEnvVars(variableNames) {
  const missing = variableNames.filter((n) => !process.env[n] || String(process.env[n]).trim() === '');
  if (missing.length) {
    const locations = candidatePaths.filter((p) => fs.existsSync(p)).map((p) => path.relative(projectRoot, p)).join(', ') || 'no .env files found';
    const message = `Missing required env vars: ${missing.join(', ')}. Checked: ${locations}. Add them to server/.env.`;
    const error = new Error(message);
    error.name = 'EnvVarsMissingError';
    throw error;
  }
}


