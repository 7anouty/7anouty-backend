import { ApiProperty } from '@nestjs/swagger';
import { RecommendationScoreDto } from './recommendation-score.dto';

export class RecommendationResultDto {
  @ApiProperty({ example: 'cmclient123' })
  clientId!: string;

  @ApiProperty({ example: ['cmprod123', 'cmprod456', 'cmprod789'] })
  productIds!: string[];

  @ApiProperty({ type: [RecommendationScoreDto] })
  scores!: RecommendationScoreDto[];

  @ApiProperty({ example: false })
  cached!: boolean;

  @ApiProperty({ example: '2026-05-15T17:00:00.000Z' })
  generatedAt!: string;
}
