import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNumber,
  Max,
  Min,
} from 'class-validator';

export class PreverFpgaDto {
  @ApiProperty({
    type: [Number],
    minItems: 14,
    maxItems: 14,
    description:
      '14 valores diários na ordem do modelo: cotas em cm, da mais antiga à mais recente, seguidas pelas chuvas em mm. Cada valor ×100 deve caber em inteiro de 32 bits com sinal.',
  })
  @IsArray()
  @ArrayMinSize(14)
  @ArrayMaxSize(14)
  @IsNumber({}, { each: true })
  @Min(-21474836.48, { each: true })
  @Max(21474836.47, { each: true })
  entradas!: number[];
}

export class PrevisaoFpgaResponseDto {
  @ApiProperty({
    description: 'Previsão do modelo em centímetros.',
    example: 35.2,
  })
  previsaoCm!: number;
}
