import { IsEmail, IsIn, IsString, Length } from 'class-validator';
import type { ContactMessage } from './contact-message.entity';

/** Formulaire de la page Contact. */
export class ContactDto {
  @IsString() @Length(2, 80) name!: string;
  @IsEmail({}, { message: 'Adresse e-mail invalide' }) email!: string;
  @IsIn(['question', 'tuteur', 'probleme', 'partenariat']) topic!: ContactMessage['topic'];
  @IsString() @Length(10, 2000, { message: 'Ton message doit faire au moins 10 caractères' }) message!: string;
}
