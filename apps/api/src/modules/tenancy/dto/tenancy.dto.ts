import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateOrganizationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;
}

export class CreateBusinessDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(3)
  @IsIn(['physical', 'digital', 'service'], { each: true })
  businessTypes: string[];

  @IsOptional()
  @IsString()
  @MaxLength(80)
  industry?: string;

  @IsOptional()
  @Matches(/^[A-Z]{2}$/, { message: 'country must be a two-letter code such as NG' })
  country?: string;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be a three-letter code such as NGN' })
  currency?: string;
}

export class AddMemberDto {
  @IsEmail()
  email: string;

  @IsIn(['admin', 'staff', 'accountant', 'viewer'])
  role: 'admin' | 'staff' | 'accountant' | 'viewer';
}

export class ChangeRoleDto {
  @IsIn(['admin', 'staff', 'accountant', 'viewer'])
  role: 'admin' | 'staff' | 'accountant' | 'viewer';
}
