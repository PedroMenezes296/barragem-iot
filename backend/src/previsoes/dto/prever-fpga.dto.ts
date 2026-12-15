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
    minItems: 7,
    maxItems: 7,
    description:
      '7 níveis da água em cm, da medição mais antiga à mais recente, sem chuva. O intervalo e o horizonte dependem do modelo instalado. Cada valor ×100 deve caber em inteiro de 32 bits com sinal.',
  })
  @IsArray()
  @ArrayMinSize(7)
  @ArrayMaxSize(7)
  @IsNumber({}, { each: true })
  @Min(-21474836.48, { each: true })
  @Max(21474836.47, { each: true })
  entradas!: number[];
}

export class PrevisaoFpgaResponseDto {
  @ApiProperty({
    description: 'Saída do modelo, apresentada em centímetros pelo contrato da maquete. O modelo original de rio ainda não foi validado nessa unidade e escala.',
    example: 35.2,
  })
  previsaoCm!: number;
}
