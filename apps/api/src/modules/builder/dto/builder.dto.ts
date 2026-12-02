import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestBuildDto {
  @IsIn(['agent', 'product', 'website'])
  kind: 'agent' | 'product' | 'website';

  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  prompt: string;
}

export class RenameBuildRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title: string;
}
