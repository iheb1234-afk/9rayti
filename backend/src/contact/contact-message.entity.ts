import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Message envoyé depuis la page Contact (sitemap : « À propos, contact, CGU »). */
@Entity('message_contact')
export class ContactMessage {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 80 })
  name!: string;

  @Column({ length: 120 })
  email!: string;

  @Column({ type: 'varchar', length: 20 })
  topic!: 'question' | 'tuteur' | 'probleme' | 'partenariat';

  @Column({ type: 'text' })
  message!: string;

  @Column({ type: 'varchar', length: 10, default: 'nouveau' })
  status!: 'nouveau' | 'traite';

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
