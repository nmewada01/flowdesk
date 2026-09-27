import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { databaseConfig } from './db_config/database.config';
import { modelsList } from './models';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { IssuesModule } from './modules/issues/issues.module';
import { CommentsModule } from './modules/comments/comments.module';

@Module({
  imports: [
    SequelizeModule.forRoot({
      ...databaseConfig,
      models: modelsList,
      synchronize: false,
      autoLoadModels: true,
      logging: console.log,
    }),
    UsersModule,
    RolesModule,
    AuthModule,
    ProjectsModule,
    IssuesModule,
    CommentsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
