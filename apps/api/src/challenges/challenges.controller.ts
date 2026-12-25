import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChallengesService } from './challenges.service';
import { StartChallengeDto } from './dto';

@UseGuards(JwtAuthGuard)
@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challenges: ChallengesService) {}

  @Get()
  list(@Req() req: any) {
    return this.challenges.list(req.user.userId);
  }

  @Post()
  start(@Req() req: any, @Body() dto: StartChallengeDto) {
    return this.challenges.start(req.user.userId, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.challenges.remove(id, req.user.userId);
  }

  @Post(':id/days/:day')
  markDay(@Param('id', ParseUUIDPipe) id: string, @Param('day', ParseIntPipe) day: number, @Req() req: any) {
    return this.challenges.markDay(id, req.user.userId, day);
  }

  @Delete(':id/days/:day')
  unmarkDay(@Param('id', ParseUUIDPipe) id: string, @Param('day', ParseIntPipe) day: number, @Req() req: any) {
    return this.challenges.unmarkDay(id, req.user.userId, day);
  }
}
