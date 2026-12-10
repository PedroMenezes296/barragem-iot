import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { AlertasService } from './alertas.service.js';
import {
  AlarmConfigDto,
  AlarmStatusDto,
  AlarmStatusQueryDto,
  UpdateAlarmConfigDto,
} from './alertas.dto.js';

@ApiTags('Alertas')
@Controller('alertas')
@ApiServiceUnavailableResponse({
  description:
    'Falha ao consultar ou persistir a configuração ou o estado dos alarmes.',
})
export class AlertasController {
  constructor(private readonly service: AlertasService) {}

  @Get('configuracao')
  @ApiOperation({
    summary: 'Consultar limites persistidos dos alarmes da maquete',
  })
  @ApiOkResponse({ type: AlarmConfigDto })
  getConfig() {
    return this.service.getConfig();
  }

  @Put('configuracao')
  @ApiOperation({
    summary:
      'Salvar calibração de 100% e limites percentuais; exige 0 <= seca < atenção < inundação <= 100%',
  })
  @ApiOkResponse({ type: AlarmConfigDto })
  @ApiBadRequestResponse({ description: 'Limites ou dispositivo inválidos.' })
  update(@Body() input: UpdateAlarmConfigDto) {
    return this.service.update(input);
  }

  @Get('estado')
  @ApiOperation({
    summary:
      'Avaliar a última leitura recebida do dispositivo configurado; expira após 30 segundos',
  })
  @ApiOkResponse({ type: AlarmStatusDto })
  getStatus(@Query() query: AlarmStatusQueryDto) {
    return this.service.getStatus(query.idDispositivo);
  }
}
