import { MigrationInterface, QueryRunner } from 'typeorm';

/** Schéma initial : les 16 tables de 9rayti, leurs index et leurs clés étrangères. */
export class SchemaInitial1797568476437 implements MigrationInterface {
  name = 'SchemaInitial1797568476437';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "matiere" ("id" SERIAL NOT NULL, "code" character varying NOT NULL, "nameFr" character varying NOT NULL, "nameAr" character varying NOT NULL, "nameEn" character varying NOT NULL, CONSTRAINT "UQ_515728844635ba7121f7a029e03" UNIQUE ("code"), CONSTRAINT "PK_dc64751218014af8d3ef885facb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "tarif" ("id" SERIAL NOT NULL, "pricePerHourMillimes" integer NOT NULL, "tutorId" uuid, "subjectId" integer, CONSTRAINT "UQ_e429d0da3eda63fb90d59c447f8" UNIQUE ("tutorId", "subjectId"), CONSTRAINT "PK_e0032bad5ceec96efad86c45944" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "creneau" ("id" SERIAL NOT NULL, "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "durationMin" integer NOT NULL DEFAULT '60', "booked" boolean NOT NULL DEFAULT false, "tutorId" uuid, CONSTRAINT "PK_2afc16b8433640c8b9cae93b4e0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_9a147b20b01ee75a2da43ce8ea" ON "creneau" ("tutorId", "startsAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "profil_tuteur" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "bio" text NOT NULL DEFAULT '', "declaredAverage" real, "status" character varying(12) NOT NULL DEFAULT 'en_attente', "languages" text NOT NULL DEFAULT 'fr', "minutesTaught" integer NOT NULL DEFAULT '0', "ratingSum" integer NOT NULL DEFAULT '0', "ratingCount" integer NOT NULL DEFAULT '0', "requestsReceived" integer NOT NULL DEFAULT '0', "requestsAnswered" integer NOT NULL DEFAULT '0', "userId" uuid, CONSTRAINT "REL_8ce654c4847820e991e8bd1a7c" UNIQUE ("userId"), CONSTRAINT "PK_2f8c8be05ab5061e6dc0834f252" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "compte" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "passwordHash" character varying NOT NULL, "role" character varying(10) NOT NULL, "firstName" character varying NOT NULL, "lastName" character varying NOT NULL, "school" character varying NOT NULL DEFAULT '', "year" character varying NOT NULL DEFAULT '', "lang" character varying(2) NOT NULL DEFAULT 'fr', "avatarVersion" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_ff1aa77bbc036dba7200ddcc237" UNIQUE ("email"), CONSTRAINT "PK_fe8b9e894bf80fbe677b14f9f8c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "photo_profil" ("userId" uuid NOT NULL, "mime" character varying(20) NOT NULL, "data" bytea NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_934f95f25b48a0c82abfdaaf256" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "document" ("id" SERIAL NOT NULL, "kind" character varying(8) NOT NULL, "name" character varying NOT NULL, "url" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "requestId" uuid, CONSTRAINT "PK_e57d3357f83f3cdc0acffc3d777" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "demande" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "durationMin" integer NOT NULL, "state" character varying(16) NOT NULL DEFAULT 'en_attente', "amountMillimes" integer NOT NULL, "feeMillimes" integer NOT NULL, "payWith" character varying(8) NOT NULL, "attachmentName" character varying, "message" text NOT NULL DEFAULT '', "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "answeredAt" TIMESTAMP WITH TIME ZONE, "doneAt" TIMESTAMP WITH TIME ZONE, "payoutAt" TIMESTAMP WITH TIME ZONE, "reportReason" text, "resolutionNote" text, "recap" text, "jitsiRoom" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "studentId" uuid, "tutorId" uuid, "subjectId" integer, "slotId" integer, CONSTRAINT "PK_2102b7ec243910dfa64f15482a1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "avis" ("id" SERIAL NOT NULL, "rating" integer NOT NULL, "comment" text NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "requestId" uuid, CONSTRAINT "REL_b103ff2c81331f0fa85f1dfd5d" UNIQUE ("requestId"), CONSTRAINT "PK_a570ebb160501a5b4f8afcde062" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "type" character varying(30) NOT NULL, "params" jsonb NOT NULL DEFAULT '{}', "link" character varying(200), "readAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_705b6c7cdf9b2c2ff7ac7872cb7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_039c7fcba309434f48b3ffaa58" ON "notification" ("userId", "createdAt") `);
    await queryRunner.query(
      `CREATE TABLE "message" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fromRole" character varying(10) NOT NULL, "body" text NOT NULL, "masked" boolean NOT NULL DEFAULT false, "readAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "studentId" uuid, "tutorId" uuid, CONSTRAINT "PK_ba01f0a3e0123651915008bc578" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b968cda1f41a3b391dcdcab392" ON "message" ("studentId", "tutorId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "favori" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "studentId" uuid, "tutorId" uuid, CONSTRAINT "UQ_56d5f889c296c675e91b7b6bf40" UNIQUE ("studentId", "tutorId"), CONSTRAINT "PK_bb8c8f31465ecd92c477b8ba45c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "session_examen" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "durationMin" integer NOT NULL, "placesMin" integer NOT NULL, "placesMax" integer NOT NULL, "pricePerPlaceMillimes" integer NOT NULL, "description" text NOT NULL DEFAULT '', "status" character varying(10) NOT NULL DEFAULT 'ouverte', "tutorId" uuid, "subjectId" integer, CONSTRAINT "PK_4341c492dd95809537bbf5ac140" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "place" ("id" SERIAL NOT NULL, "sessionId" uuid, "studentId" uuid, CONSTRAINT "UQ_40398fa83fec6c9bafdf966e560" UNIQUE ("sessionId", "studentId"), CONSTRAINT "PK_96ab91d43aa89c5de1b59ee7cca" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "mouvement_credit" ("id" SERIAL NOT NULL, "amountMillimes" integer NOT NULL, "reason" character varying(14) NOT NULL, "label" character varying NOT NULL DEFAULT '', "requestId" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_9963122aeb1c11b78dee7c3034a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "message_contact" ("id" SERIAL NOT NULL, "name" character varying(80) NOT NULL, "email" character varying(120) NOT NULL, "topic" character varying(20) NOT NULL, "message" text NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'nouveau', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_879337e5308cb60ca30309aa896" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "tarif" ADD CONSTRAINT "FK_6122c68a98124ba9920e0c871ed" FOREIGN KEY ("tutorId") REFERENCES "profil_tuteur"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tarif" ADD CONSTRAINT "FK_c1ce27c27755bfb791041469865" FOREIGN KEY ("subjectId") REFERENCES "matiere"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "creneau" ADD CONSTRAINT "FK_671d9db3dbe8d4ffea58d4c74a2" FOREIGN KEY ("tutorId") REFERENCES "profil_tuteur"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "profil_tuteur" ADD CONSTRAINT "FK_8ce654c4847820e991e8bd1a7c5" FOREIGN KEY ("userId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "photo_profil" ADD CONSTRAINT "FK_934f95f25b48a0c82abfdaaf256" FOREIGN KEY ("userId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "document" ADD CONSTRAINT "FK_0f91fd1ee54192fd2c36730d0ac" FOREIGN KEY ("requestId") REFERENCES "demande"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "demande" ADD CONSTRAINT "FK_868eac04156720ab96ec4e1cf50" FOREIGN KEY ("studentId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "demande" ADD CONSTRAINT "FK_0c06e0f2e892081d88ecf46c883" FOREIGN KEY ("tutorId") REFERENCES "profil_tuteur"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "demande" ADD CONSTRAINT "FK_ff987e940a82b4cc51b302f6e7d" FOREIGN KEY ("subjectId") REFERENCES "matiere"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "demande" ADD CONSTRAINT "FK_0caf63a33edb8d2d976012c2e33" FOREIGN KEY ("slotId") REFERENCES "creneau"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "avis" ADD CONSTRAINT "FK_b103ff2c81331f0fa85f1dfd5dc" FOREIGN KEY ("requestId") REFERENCES "demande"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification" ADD CONSTRAINT "FK_1ced25315eb974b73391fb1c81b" FOREIGN KEY ("userId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "message" ADD CONSTRAINT "FK_2d775ba0451767b7ed33a7d75e1" FOREIGN KEY ("studentId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "message" ADD CONSTRAINT "FK_5b495b6da25b956af709f720604" FOREIGN KEY ("tutorId") REFERENCES "profil_tuteur"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favori" ADD CONSTRAINT "FK_4be4a70599b56b8ed00f96958ce" FOREIGN KEY ("studentId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favori" ADD CONSTRAINT "FK_fe3e8e6e0cc4b4214be68f70290" FOREIGN KEY ("tutorId") REFERENCES "profil_tuteur"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "session_examen" ADD CONSTRAINT "FK_a8bd0bfa17728fcdbb6794ef6b9" FOREIGN KEY ("tutorId") REFERENCES "profil_tuteur"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "session_examen" ADD CONSTRAINT "FK_f92f60c96a7c2ce09bd87da1156" FOREIGN KEY ("subjectId") REFERENCES "matiere"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "place" ADD CONSTRAINT "FK_9d7e7ea5c61996a787a51f737d0" FOREIGN KEY ("sessionId") REFERENCES "session_examen"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "place" ADD CONSTRAINT "FK_89f4215a1f164f5ad80b2959a44" FOREIGN KEY ("studentId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "mouvement_credit" ADD CONSTRAINT "FK_a8821173f4493261fe22a6d8490" FOREIGN KEY ("userId") REFERENCES "compte"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "mouvement_credit" DROP CONSTRAINT "FK_a8821173f4493261fe22a6d8490"`);
    await queryRunner.query(`ALTER TABLE "place" DROP CONSTRAINT "FK_89f4215a1f164f5ad80b2959a44"`);
    await queryRunner.query(`ALTER TABLE "place" DROP CONSTRAINT "FK_9d7e7ea5c61996a787a51f737d0"`);
    await queryRunner.query(`ALTER TABLE "session_examen" DROP CONSTRAINT "FK_f92f60c96a7c2ce09bd87da1156"`);
    await queryRunner.query(`ALTER TABLE "session_examen" DROP CONSTRAINT "FK_a8bd0bfa17728fcdbb6794ef6b9"`);
    await queryRunner.query(`ALTER TABLE "favori" DROP CONSTRAINT "FK_fe3e8e6e0cc4b4214be68f70290"`);
    await queryRunner.query(`ALTER TABLE "favori" DROP CONSTRAINT "FK_4be4a70599b56b8ed00f96958ce"`);
    await queryRunner.query(`ALTER TABLE "message" DROP CONSTRAINT "FK_5b495b6da25b956af709f720604"`);
    await queryRunner.query(`ALTER TABLE "message" DROP CONSTRAINT "FK_2d775ba0451767b7ed33a7d75e1"`);
    await queryRunner.query(`ALTER TABLE "notification" DROP CONSTRAINT "FK_1ced25315eb974b73391fb1c81b"`);
    await queryRunner.query(`ALTER TABLE "avis" DROP CONSTRAINT "FK_b103ff2c81331f0fa85f1dfd5dc"`);
    await queryRunner.query(`ALTER TABLE "demande" DROP CONSTRAINT "FK_0caf63a33edb8d2d976012c2e33"`);
    await queryRunner.query(`ALTER TABLE "demande" DROP CONSTRAINT "FK_ff987e940a82b4cc51b302f6e7d"`);
    await queryRunner.query(`ALTER TABLE "demande" DROP CONSTRAINT "FK_0c06e0f2e892081d88ecf46c883"`);
    await queryRunner.query(`ALTER TABLE "demande" DROP CONSTRAINT "FK_868eac04156720ab96ec4e1cf50"`);
    await queryRunner.query(`ALTER TABLE "document" DROP CONSTRAINT "FK_0f91fd1ee54192fd2c36730d0ac"`);
    await queryRunner.query(`ALTER TABLE "photo_profil" DROP CONSTRAINT "FK_934f95f25b48a0c82abfdaaf256"`);
    await queryRunner.query(`ALTER TABLE "profil_tuteur" DROP CONSTRAINT "FK_8ce654c4847820e991e8bd1a7c5"`);
    await queryRunner.query(`ALTER TABLE "creneau" DROP CONSTRAINT "FK_671d9db3dbe8d4ffea58d4c74a2"`);
    await queryRunner.query(`ALTER TABLE "tarif" DROP CONSTRAINT "FK_c1ce27c27755bfb791041469865"`);
    await queryRunner.query(`ALTER TABLE "tarif" DROP CONSTRAINT "FK_6122c68a98124ba9920e0c871ed"`);
    await queryRunner.query(`DROP TABLE "message_contact"`);
    await queryRunner.query(`DROP TABLE "mouvement_credit"`);
    await queryRunner.query(`DROP TABLE "place"`);
    await queryRunner.query(`DROP TABLE "session_examen"`);
    await queryRunner.query(`DROP TABLE "favori"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b968cda1f41a3b391dcdcab392"`);
    await queryRunner.query(`DROP TABLE "message"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_039c7fcba309434f48b3ffaa58"`);
    await queryRunner.query(`DROP TABLE "notification"`);
    await queryRunner.query(`DROP TABLE "avis"`);
    await queryRunner.query(`DROP TABLE "demande"`);
    await queryRunner.query(`DROP TABLE "document"`);
    await queryRunner.query(`DROP TABLE "photo_profil"`);
    await queryRunner.query(`DROP TABLE "compte"`);
    await queryRunner.query(`DROP TABLE "profil_tuteur"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_9a147b20b01ee75a2da43ce8ea"`);
    await queryRunner.query(`DROP TABLE "creneau"`);
    await queryRunner.query(`DROP TABLE "tarif"`);
    await queryRunner.query(`DROP TABLE "matiere"`);
  }
}
