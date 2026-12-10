import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../dist/app.module.js';
import { PrismaService } from '../dist/prisma/prisma.service.js';

// Exporta os DTOs reais sem iniciar o backend nem conectar ao banco.
const module = await Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(PrismaService)
  .useValue({})
  .compile();
const app = module.createNestApplication({ logger: false });
try {
  const config = new DocumentBuilder()
    .setTitle('BarragemIoT API')
    .setDescription(
      'API de recebimento e consulta de leituras dos sensores de monitoramento de barragens. Documenta o comportamento atualmente implementado.',
    )
    .setVersion('1.0.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  await writeFile(
    new URL(
      '../../frontend/barragemIot-v2/openapi/backend.json',
      import.meta.url,
    ),
    JSON.stringify(document, null, 2) + '\n',
  );
  console.log('OpenAPI exportado dos DTOs do backend, sem conexão ao banco.');
} finally {
  await app.close();
}
