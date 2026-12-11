import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiGatewayTimeoutResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  PreverFpgaDto,
  PrevisaoFpgaResponseDto,
} from './dto/prever-fpga.dto.js';
import { FpgaService } from './fpga.service.js';

@ApiTags('Previsoes')
@Controller('previsoes')
export class PrevisoesController {
  constructor(private readonly fpga: FpgaService) {}

  @Post('fpga')
  @ApiOperation({ summary: 'Executa a inferência na FPGA pela JTAG UART.' })
  @ApiCreatedResponse({ type: PrevisaoFpgaResponseDto })
  @ApiBadRequestResponse({
    description: 'Informe exatamente 14 números dentro da faixa serializável.',
  })
  @ApiServiceUnavailableResponse({
    description: 'Terminal JTAG indisponível ou entrada rejeitada pela FPGA.',
  })
  @ApiGatewayTimeoutResponse({
    description: 'A FPGA não respondeu dentro do tempo limite.',
  })
  prever(@Body() dados: PreverFpgaDto) {
    return this.fpga.prever(dados.entradas);
  }
}
