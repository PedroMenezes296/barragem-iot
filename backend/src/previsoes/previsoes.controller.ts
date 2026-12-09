import { Body, Controller, Post } from '@nestjs/common';
import { PreverFpgaDto } from './dto/prever-fpga.dto.js';
import { FpgaService } from './fpga.service.js';

@Controller('previsoes')
export class PrevisoesController {
  constructor(private readonly fpga: FpgaService) {}

  @Post('fpga')
  prever(@Body() dados: PreverFpgaDto) {
    return this.fpga.prever(dados.entradas);
  }
}
