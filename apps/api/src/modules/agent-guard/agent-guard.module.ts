import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgentPolicy } from './entities/agent-policy.entity';
import { PendingAgentAction } from './entities/pending-agent-action.entity';
import { AgentGuardController } from './agent-guard.controller';
import { AgentGuardService } from './agent-guard.service';

// Exports the service so every module that lets an agent act can ask it
// first. This is the kernel's permission check.
@Module({
  imports: [TypeOrmModule.forFeature([AgentPolicy, PendingAgentAction])],
  controllers: [AgentGuardController],
  providers: [AgentGuardService],
  exports: [AgentGuardService],
})
export class AgentGuardModule {}
