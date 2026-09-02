import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SequelizeModule } from '@nestjs/sequelize';
import { databaseConfig } from './db_config/database.config';
import { modelsList } from './models';

@Module({
  imports: [
    SequelizeModule.forRoot({
      ...databaseConfig,
      models: modelsList,
      synchronize: false,
      autoLoadModels: true,
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
