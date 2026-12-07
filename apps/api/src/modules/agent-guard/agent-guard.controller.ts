import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Request } from '@nestjs/common';
import { AgentGuardService } from './agent-guard.service';
import { EvaluateActionDto, SetPolicyDto } from './dto/agent-guard.dto';

// Zero-trust entry points: the owner always comes from the authenticated
// request, never from the body.
@Controller('agent-guard')
export class AgentGuardController {
  constructor(private readonly guard: AgentGuardService) {}

  @Get('policies')
  listPolicies(@Request() req: any) {
    return this.guard.listPolicies(req.user.id);
  }

  @Put('policies/:category')
  setPolicy(@Request() req: any, @Param('category') category: string, @Body() dto: SetPolicyDto) {
    return this.guard.setPolicy(req.user.id, category, dto);
  }

  @Post('evaluate')
  evaluate(@Request() req: any, @Body() dto: EvaluateActionDto) {
    return this.guard.evaluate(req.user.id, dto);
  }

  @Get('pending')
  listPending(@Request() req: any) {
    return this.guard.listPending(req.user.id);
  }

  @Post('pending/:id/approve')
  approve(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.guard.approve(req.user.id, id);
  }

  @Post('pending/:id/reject')
  reject(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.guard.reject(req.user.id, id);
  }
}
