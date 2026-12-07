import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: true, credentials: true });

  const config = new DocumentBuilder()
    .setTitle('PulseTrace Observability API')
    .setDescription('Live VPS Service Monitor, Error Fingerprinting & Zero-Dep Browser Telemetry SDK')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'PulseTrace NOC API Docs',
    customCss: `
      body, .swagger-ui { background: #09090b !important; color: #f4f4f5 !important; }
      .swagger-ui .topbar { display: none !important; }
      .swagger-ui .info .title, .swagger-ui .opblock-tag, .swagger-ui .opblock-summary-path, .swagger-ui .opblock-summary-description { color: #f4f4f5 !important; }
      .swagger-ui .opblock { background: #111113 !important; border-color: #27272a !important; }
      .swagger-ui .scheme-container { background: #111113 !important; box-shadow: none !important; border-bottom: 1px solid #27272a; }
      .swagger-ui .btn.execute { background: #22c55e !important; border-color: #22c55e !important; color: #09090b !important; font-weight: 700 !important; }
    `,
  });

  const port = Number(process.env.PORT || 4023);
  await app.listen(port, '0.0.0.0');
  console.log(`PulseTrace API listening on http://0.0.0.0:${port}`);
}
bootstrap();
