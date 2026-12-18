import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Min } from 'class-validator';

/** Corps et paramètres des routes d'administration. */
export class ResolveDto {
  @IsIn(['rembourser', 'verser']) decision!: 'rembourser' | 'verser';
  @IsOptional() @IsString() @Length(0, 500) note?: string;
}

export class SubjectDto {
  @IsString() @Matches(/^[a-z0-9-]{2,40}$/, { message: 'Code : minuscules, chiffres et tirets' }) code!: string;
  @IsString() @Length(2, 60) nameFr!: string;
  @IsString() @Length(2, 60) nameAr!: string;
  @IsString() @Length(2, 60) nameEn!: string;
}

export class SubjectPatchDto {
  @IsOptional() @IsString() @Length(2, 60) nameFr?: string;
  @IsOptional() @IsString() @Length(2, 60) nameAr?: string;
  @IsOptional() @IsString() @Length(2, 60) nameEn?: string;
}

export class RequestsQuery {
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() @Length(0, 60) search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}

export class ContactPatchDto {
  @IsIn(['nouveau', 'traite']) status!: 'nouveau' | 'traite';
}
