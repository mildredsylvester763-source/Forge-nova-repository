import { IsNumber } from 'class-validator';

export class PersonalRunwayDto {
  @IsNumber()
  savings: number;

  @IsNumber()
  monthlyPersonalExpenses: number;

  @IsNumber()
  monthlyPortfolioNetIncome: number;
}
