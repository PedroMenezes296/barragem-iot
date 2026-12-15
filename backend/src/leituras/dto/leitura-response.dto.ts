import { ApiProperty } from '@nestjs/swagger';
import {
  RESISTIVE_STATES,
  type ResistiveState,
} from '../../alertas/resistive-level.js';
import {
  AlarmConfigDto,
  ALARM_STATES,
  type AlarmState,
} from '../../alertas/alertas.dto.js';

// Modelos exclusivos da documentação; não participam da persistência ou validação.
export class LeituraResponseDto {
  @ApiProperty({
    type: String,
    description: 'ObjectId do MongoDB exposto pelo Prisma como id.',
    example: '507f1f77bcf86cd799439011',
  })
  id!: string;

  @ApiProperty({
    type: 'integer',
    description: 'Versão do contrato armazenada.',
    example: 1,
  })
  versao!: number;

  @ApiProperty({
    type: String,
    description: 'Identificador do dispositivo.',
    example: 'arduino-mega-01',
  })
  idDispositivo!: string;

  @ApiProperty({
    type: String,
    description: 'Identificador da medição.',
    example: 'arduino-mega-01-20261022T160000-001',
  })
  idLeitura!: string;

  @ApiProperty({
    type: String,
    description: 'Horário do RTC em ISO 8601 com fuso; na ausência do RTC, horário de recebimento do backend em UTC.',
    example: '2026-10-22T16:00:00-03:00',
  })
  timestampRtc!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Distância sensor–água em cm; null quando ausente.',
    example: 35.7,
  })
  distanciaCm!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Nível em cm calculado pelo backend (distanciaFundoCm - distanciaCm); null sem referência válida para o dispositivo ou distância mensurável. Zero é válido.',
    example: 14.3,
  })
  nivelUltrassonicoCm!: number | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: 1023,
    nullable: true,
    description:
      'Leitura bruta de A0, sem conversão em cm; null quando ausente.',
    example: 731,
  })
  resistivoRaw!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Altura resistiva desde o fundo em cm, calculada no backend dentro da faixa sensível. Null sem calibração ou nos limites seco/coberto. Registros anteriores preservam o significado original.',
    example: 3.2,
  })
  nivelResistivoCm!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Percentual resistivo da altura de cheio da barragem; null fora da faixa ou em registros antigos.',
  })
  percentualResistivoPct!: number | null;

  @ApiProperty({
    enum: [...RESISTIVE_STATES],
    nullable: true,
    description:
      'Estado da faixa resistiva; null em registros anteriores ao cálculo no backend.',
  })
  estadoResistivo!: ResistiveState | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Umidade relativa em porcentagem; null quando ausente.',
    example: 65,
  })
  umidadePct!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 50,
    description:
      'Percentual calculado e salvo na chegada da leitura; null em registros antigos ou sem calibração.',
  })
  percentualNivelPct!: number | null;

  @ApiProperty({
    enum: [...ALARM_STATES],
    nullable: true,
    description:
      'Classificação histórica no recebimento; não representa a validade atual da leitura.',
  })
  estadoNaLeitura!: AlarmState | null;

  @ApiProperty({
    type: AlarmConfigDto,
    nullable: true,
    description:
      'Cópia imutável da configuração usada no cálculo; null em leituras antigas.',
  })
  configuracaoCalculo!: AlarmConfigDto | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description:
      'Horário de recebimento gerado no backend e salvo no banco, serializado em UTC.',
    example: '2026-10-22T19:00:01.000Z',
  })
  recebidoEm!: string;
}

export class CreateLeituraResponseDto {
  @ApiProperty({
    type: String,
    description: 'Confirmação de armazenamento.',
    example: 'Leitura armazenada com sucesso!',
  })
  mensagem!: string;

  @ApiProperty({
    type: LeituraResponseDto,
    description: 'Leitura persistida no MongoDB.',
  })
  leitura!: LeituraResponseDto;
}
