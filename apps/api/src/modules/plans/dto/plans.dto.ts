import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const PLAN_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{0,49}$/;
export const FEATURE_KEY_PATTERN = /^[a-z][a-z0-9_]{0,59}$/;

export class QuotaDto {
  @IsIn(['llm_tokens', 'gpu_seconds', 'video_minutes', 'voice_minutes', 'messages', 'storage_gb', 'api_calls'])
  driver: string;

  // null = unlimited, 0 = none.
  @IsOptional()
  @IsNumber()
  @Min(0)
  allowance?: number | null;

  @IsIn(['hard-stop', 'ask-upgrade', 'allow-overage'])
  onLimit: 'hard-stop' | 'ask-upgrade' | 'allow-overage';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  warnAtPercent?: number;
}

export class UpsertPlanDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  // null = no seat limit.
  @IsOptional()
  @IsInt()
  @Min(1)
  seats?: number | null;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsArray()
  @ArrayMaxSize(500)
  @Matches(FEATURE_KEY_PATTERN, { each: true })
  features: string[];

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => QuotaDto)
  quotas: QuotaDto[];
}

export class SetOrganizationPlanDto {
  // null takes the organization off any plan.
  @IsOptional()
  @Matches(PLAN_KEY_PATTERN)
  planKey?: string | null;
}
