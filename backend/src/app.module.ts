import { REDIS, RedisModule } from './redis/redis.module';
import { RedisThrottlerStorage } from './redis/redis-throttler.storage';
import { AdvisorModule } from './advisor/advisor.module';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import type Redis from 'ioredis';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CatalogModule } from './catalog/catalog.module';
import { Subject } from './catalog/subject.entity';
import { ContactModule } from './contact/contact.module';
import { CreditsModule } from './credits/credits.module';
import { MIGRATIONS } from './database/migrations';
import { ExamSessionsModule } from './exam-sessions/exam-sessions.module';
import { FavoritesModule } from './favorites/favorites.module';
import { MessagesModule } from './messages/messages.module';
import { NotificationsModule } from './notifications/notifications.module';
import { RequestsModule } from './requests/requests.module';
import { SeedService } from './seed/seed.service';
import { ProfilePhoto } from './users/profile-photo.entity';
import { User } from './users/user.entity';
import { UsersController } from './users/users.controller';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL ?? 'postgres://rayti:rayti@localhost:5433/rayti',
      autoLoadEntities: true,
      // Le schéma vient des migrations versionnées (src/database/migrations), exécutées au démarrage.
      synchronize: false,
      migrations: MIGRATIONS,
      migrationsRun: true,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      // DB_LOGGING=true affiche chaque requête SQL envoyée à PostgreSQL (démonstration, débogage).
      logging: process.env.DB_LOGGING === 'true' ? ['query', 'error'] : ['error'],
      logger: 'simple-console',
    }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'change-me-in-production',
      signOptions: { expiresIn: '7d' },
    }),
    ScheduleModule.forRoot(),
    // Limite de requêtes par adresse IP, appliquée à la connexion et à l'inscription (auth.controller.ts).
    // Compteur en mémoire, ou dans Redis si REDIS_URL est défini (partagé entre les instances de l'API).
    RedisModule,
    ThrottlerModule.forRootAsync({
      inject: [REDIS],
      useFactory: (redis: Redis | null) => ({
        throttlers: [{ ttl: 60_000, limit: Number(process.env.AUTH_RATE_LIMIT ?? 10) }],
        errorMessage: 'Trop de tentatives. Réessaie dans une minute.',
        storage: redis ? new RedisThrottlerStorage(redis) : undefined,
      }),
    }),
    TypeOrmModule.forFeature([User, Subject, ProfilePhoto]),
    NotificationsModule,
    CreditsModule,
    CatalogModule,
    AdvisorModule,
    RequestsModule,
    ExamSessionsModule,
    AdminModule,
    FavoritesModule,
    MessagesModule,
    ContactModule,
  ],
  controllers: [AppController, AuthController, UsersController],
  providers: [AuthService, SeedService],
})
export class AppModule {}
