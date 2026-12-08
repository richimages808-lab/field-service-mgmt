import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = join(here, '..');
const distDir = join(webRoot, 'dist');
const publicDir = join(webRoot, '..', '..', 'firebase', 'public');

if (!existsSync(distDir)) {
    throw new Error(`Build output directory not found: ${distDir}`);
}

const targetAssets = join(publicDir, 'assets');
if (existsSync(targetAssets)) {
    rmSync(targetAssets, { recursive: true, force: true });
}

cpSync(distDir, publicDir, { recursive: true, force: true });
console.log(`[sync-hosting] Synced ${distDir} -> ${publicDir}`);
