// Lance l'API 9rayti avec le journal SQL et horodate chaque ligne (ms) : « <horodatage>\t<ligne> ».
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const out = createWriteStream(process.argv[2] ?? fileURLToPath(new URL('./sortie/api.log', import.meta.url)), { flags: 'w' });
const api = spawn('node', ['dist/main.js'], {
  cwd: fileURLToPath(new URL('../../backend', import.meta.url)),
  env: {
    // Plusieurs connexions par minute pendant le tournage.
    AUTH_RATE_LIMIT: '1000',
    ...process.env,
    DB_LOGGING: 'true',
    CORS_ORIGIN: 'http://localhost:4200,http://localhost:8092',
    NO_COLOR: '1',
  },
});
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
for (const stream of [api.stdout, api.stderr]) {
  createInterface({ input: stream }).on('line', (line) => out.write(`${Date.now()}\t${strip(line)}\n`));
}
api.on('exit', (code) => {
  out.write(`${Date.now()}\tAPI arrêtée (${code})\n`);
  process.exit(code ?? 0);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => api.kill(sig));
