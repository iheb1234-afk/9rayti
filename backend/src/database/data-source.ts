import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { MIGRATIONS } from './migrations';

/**
 * Source de données de la ligne de commande TypeORM : générer, exécuter ou annuler une migration
 * (npm run migration:generate, migration:run, migration:revert). L'API utilise la même base et
 * exécute les migrations en attente à son démarrage (app.module.ts).
 */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL ?? 'postgres://rayti:rayti@localhost:5433/rayti',
  entities: [join(__dirname, '..', '**', '*.entity.ts')],
  migrations: MIGRATIONS,
});
