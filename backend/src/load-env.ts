import { existsSync } from 'node:fs';

/**
 * Charge backend/.env s'il existe (fonction intégrée à Node depuis la 20.12, sans dépendance).
 * Importé en premier par main.ts et db-watch.ts, avant que les modules lisent process.env ;
 * une variable déjà définie dans le terminal garde sa valeur.
 */
if (existsSync('.env')) process.loadEnvFile('.env');
