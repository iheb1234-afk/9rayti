import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';

/** Demande écrite librement par l'étudiant au conseiller. */
export class AdvisorDto {
  @ApiProperty({
    example: 'J’ai un DS de probabilités jeudi, je cherche quelqu’un à moins de 25 DT, en arabe si possible',
  })
  @IsString()
  @Length(5, 500, { message: 'Décris ton besoin en 5 à 500 caractères' })
  need!: string;

  @ApiPropertyOptional({ enum: ['fr', 'ar', 'en'], default: 'fr' })
  @IsOptional()
  @IsIn(['fr', 'ar', 'en'])
  lang?: 'fr' | 'ar' | 'en';
}
