import { Module } from '@nestjs/common';
import { PrevisoesController } from './previsoes.controller.js';
import { FpgaService } from './fpga.service.js';

@Module({
  controllers: [PrevisoesController],
  providers: [FpgaService],
})
export class PrevisoesModule {}
