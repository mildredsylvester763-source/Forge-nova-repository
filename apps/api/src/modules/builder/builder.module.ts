import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BuildRequest } from './entities/build-request.entity';
import { BuilderController } from './builder.controller';
import { BuilderService } from './builder.service';
import { GenesisClientService } from './genesis-client.service';

@Module({
  imports: [TypeOrmModule.forFeature([BuildRequest])],
  controllers: [BuilderController],
  providers: [BuilderService, GenesisClientService],
  exports: [BuilderService],
})
export class BuilderModule {}
