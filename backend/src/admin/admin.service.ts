import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rate } from '../catalog/rate.entity';
import { Subject } from '../catalog/subject.entity';
import { TutorProfile } from '../catalog/tutor-profile.entity';
import { ContactMessage } from '../contact/contact-message.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { RequestsService } from '../requests/requests.service';
import { SubjectDto, SubjectPatchDto } from './admin.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(TutorProfile) private readonly tutors: Repository<TutorProfile>,
    @InjectRepository(Subject) private readonly subjects: Repository<Subject>,
    @InjectRepository(Rate) private readonly rates: Repository<Rate>,
    @InjectRepository(ContactMessage) private readonly contacts: Repository<ContactMessage>,
    private readonly requests: RequestsService,
    private readonly notifications: NotificationsService,
  ) {}

  async pendingTutors() {
    const list = await this.tutors.find({ where: { status: 'en_attente' }, relations: { user: true, rates: true } });
    return list.map((t) => ({
      id: t.id,
      name: `${t.user.firstName} ${t.user.lastName}`,
      email: t.user.email,
      school: t.user.school,
      year: t.user.year,
      declaredAverage: t.declaredAverage,
      subjects: t.rates.map((r) => r.subject.nameFr),
      createdAt: t.user.createdAt,
    }));
  }

  /** Valide le tuteur, une seule fois. Le relevé de notes n'est jamais stocké : seul le badge « vérifié » reste. */
  async validate(id: string) {
    const t = await this.tutors.findOne({ where: { id }, relations: { user: true } });
    if (!t) throw new NotFoundException('Tuteur introuvable');
    t.status = 'valide';
    await this.tutors.save(t);
    await this.notifications.notify(null, t.user.id, 'tuteur_valide', { from: '9rayti' }, '/espace-tuteur');
    return { id, status: t.status };
  }

  async overview() {
    const [validated, pending, reports, contacts] = await Promise.all([
      this.tutors.countBy({ status: 'valide' }),
      this.tutors.countBy({ status: 'en_attente' }),
      this.requests.reports().then((r) => r.length),
      this.contacts.countBy({ status: 'nouveau' }),
    ]);
    return { tutors: { validated, pending }, reports, contacts, requests: await this.requests.countByState() };
  }

  /** Matières avec le nombre de tuteurs qui les enseignent. */
  async listSubjects() {
    const [subjects, counts] = await Promise.all([
      this.subjects.find({ order: { nameFr: 'ASC' } }),
      this.rates
        .createQueryBuilder('r')
        .select('r.subjectId', 'subjectId')
        .addSelect('COUNT(*)', 'n')
        .groupBy('r.subjectId')
        .getRawMany<{ subjectId: number; n: string }>(),
    ]);
    return subjects.map((s) => ({ ...s, tutors: Number(counts.find((c) => Number(c.subjectId) === s.id)?.n ?? 0) }));
  }

  async addSubject(dto: SubjectDto) {
    if (await this.subjects.existsBy({ code: dto.code })) throw new ConflictException('Ce code de matière existe déjà');
    return this.subjects.save(this.subjects.create(dto));
  }

  async updateSubject(id: number, dto: SubjectPatchDto) {
    const s = await this.subjects.findOneBy({ id });
    if (!s) throw new NotFoundException('Matière introuvable');
    Object.assign(s, dto);
    return this.subjects.save(s);
  }

  contactMessages() {
    return this.contacts.find({ order: { createdAt: 'DESC' }, take: 100 });
  }

  async setContactStatus(id: number, status: 'nouveau' | 'traite') {
    await this.contacts.update(id, { status });
    return this.contactMessages();
  }
}
