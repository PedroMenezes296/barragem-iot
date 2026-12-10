import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MeteorologiaController } from './meteorologia.controller.js';
import { MeteorologiaService } from './meteorologia.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [MeteorologiaController],
  providers: [MeteorologiaService],
})
export class MeteorologiaModule {}
