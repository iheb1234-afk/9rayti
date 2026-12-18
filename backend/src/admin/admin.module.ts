import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Rate } from '../catalog/rate.entity';
import { Subject } from '../catalog/subject.entity';
import { TutorProfile } from '../catalog/tutor-profile.entity';
import { ContactModule } from '../contact/contact.module';
import { RequestsModule } from '../requests/requests.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/** Espace administrateur : validation des tuteurs, signalements, matières, suivi de l'activité. */
@Module({
  imports: [TypeOrmModule.forFeature([TutorProfile, Subject, Rate]), RequestsModule, ContactModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
