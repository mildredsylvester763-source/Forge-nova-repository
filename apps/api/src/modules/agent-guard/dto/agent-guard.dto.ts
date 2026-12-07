import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

// Lowercase letters, digits and hyphens: "support-agent", "ads", "collections".
export const CATEGORY_PATTERN = /^[a-z0-9][a-z0-9-]{0,49}$/;

export class SetPolicyDto {
  @IsOptional()
  @IsIn(['suggest', 'notify', 'auto'])
  autonomy?: 'suggest' | 'notify' | 'auto';

  @IsOptional()
  @IsBoolean()
  trustedForMessages?: boolean;

  // Send null to remove the cap (which turns autonomous spending off).
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  spendCapPerPeriod?: number | null;
}

export class EvaluateActionDto {
  @Matches(CATEGORY_PATTERN)
  category: string;

  @IsIn(['message', 'spend', 'irreversible', 'other'])
  kind: 'message' | 'spend' | 'irreversible' | 'other';

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  summary: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsObject()
  payload?: Record<string, any>;
}
