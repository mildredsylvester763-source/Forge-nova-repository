import { Body, Controller, Get, Param, Post, Request } from '@nestjs/common';
import { BuilderService } from './builder.service';
import { RenameBuildRequestDto, RequestBuildDto } from './dto/builder.dto';

@Controller('builder')
export class BuilderController {
  constructor(private readonly builder: BuilderService) {}

  @Post('requests')
  create(@Request() req: any, @Body() dto: RequestBuildDto) {
    return this.builder.requestBuild(req.user.id, dto.kind, dto.prompt);
  }

  @Get('requests')
  list(@Request() req: any) {
    return this.builder.list(req.user.id);
  }

  @Get('requests/:id')
  refresh(@Request() req: any, @Param('id') id: string) {
    return this.builder.refreshStatus(req.user.id, id);
  }

  @Post('requests/:id/rename')
  rename(@Request() req: any, @Param('id') id: string, @Body() dto: RenameBuildRequestDto) {
    return this.builder.rename(req.user.id, id, dto.title);
  }
}
