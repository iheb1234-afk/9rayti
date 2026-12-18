import { HttpException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { NotificationsService } from '../notifications/notifications.service';
import { ContactMessage } from './contact-message.entity';
import { ContactDto } from './contact.dto';

@Injectable()
export class ContactService {
  constructor(
    @InjectRepository(ContactMessage) private readonly messages: Repository<ContactMessage>,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: ContactDto) {
    // Anti-abus simple : pas plus de 3 messages en 10 minutes pour une même adresse.
    const recent = await this.messages.count({
      where: { email: dto.email.toLowerCase(), createdAt: MoreThan(new Date(Date.now() - 600_000)) },
    });
    if (recent >= 3) throw new HttpException('Tu nous as déjà écrit plusieurs fois, on te répond vite !', 429);
    const saved = await this.messages.save(
      this.messages.create({ ...dto, email: dto.email.toLowerCase(), name: dto.name.trim() }),
    );
    await this.notifications.notifyAdmins(
      null,
      'contact',
      { from: saved.name, topic: saved.topic },
      '/admin?onglet=contact',
    );
    return { ok: true, id: saved.id };
  }
}
