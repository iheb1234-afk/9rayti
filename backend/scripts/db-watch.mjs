// npm run db:watch : lance « la base en direct » (src/devtools/db-watch.ts). Le fichier compilé
// existe dès que l'API tourne avec `npm run start:dev` ; sinon on compile une fois.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const built = new URL('../dist/devtools/db-watch.js', import.meta.url);
if (!existsSync(built)) {
  console.log('Compilation de l’outil (une seule fois)…');
  const r = spawnSync('npx', ['nest', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
await import(built.href);
