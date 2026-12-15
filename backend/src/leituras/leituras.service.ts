import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateLeituraDto } from './dto/create-leitura.dto.js';
import { LeiturasGateway } from './leituras.gateway.js';
import { AlertasService, classifyLevel } from '../alertas/alertas.service.js';
import { calculateResistiveLevel } from '../alertas/resistive-level.js';
import {
  calculateLevel,
  calculatePercentage,
} from '../alertas/sensor-level.js';

@Injectable()
export class LeiturasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: LeiturasGateway,
    private readonly alertas: AlertasService,
  ) {}

  // Salva uma nova leitura no MongoDB
  async create(dados: CreateLeituraDto) {
    return this.alertas.withConfiguration(async (config, recebidoEm) => {
      const nivel = calculateLevel(
        dados.idDispositivo,
        dados.distanciaCm,
        config,
      );
      const percentual = calculatePercentage(nivel, config.alturaCheioCm);
      const leitura = await this.prisma.leitura.create({
        data: {
          versao: dados.versao,
          idDispositivo: dados.idDispositivo,
          idLeitura: dados.idLeitura,
          timestampRtc: dados.timestampRtc ?? recebidoEm.toISOString(),

          distanciaCm: dados.distanciaCm ?? null,
          nivelUltrassonicoCm: nivel,
          percentualNivelPct: percentual,
          estadoNaLeitura:
            dados.idDispositivo !== config.idDispositivo
              ? 'desativado'
              : nivel === null
                ? 'sem_dados'
                : classifyLevel(nivel, config),
          configuracaoCalculo: config,
          recebidoEm,
          resistivoRaw: dados.resistivoRaw ?? null,
          ...calculateResistiveLevel(
            dados.idDispositivo,
            dados.resistivoRaw,
            config,
          ),
          umidadePct: dados.umidadePct ?? null,
        },
      });

      this.realtime.notifyCreated(leitura.id);

      console.log('Leitura salva no MongoDB:', leitura);

      return {
        mensagem: 'Leitura armazenada com sucesso!',
        leitura,
      };
    });
  }

  // Consulta as leituras salvas no MongoDB
  async findAll() {
    return this.prisma.leitura.findMany({
      orderBy: {
        recebidoEm: 'desc',
      },
    });
  }
}
