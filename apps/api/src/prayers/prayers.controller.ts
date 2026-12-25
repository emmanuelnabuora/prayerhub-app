import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { limitOf, pageOf } from '../common/paging';
import { PrayersService } from './prayers.service';
import { CreatePrayerRequestDto, UpdatePrayerRequestDto, CreateCommentDto, AnswerPrayerDto, PrayerFeedQueryDto } from './dto';

@UseGuards(JwtAuthGuard)
@Controller('prayers')
export class PrayersController {
  constructor(private readonly prayersService: PrayersService) {}

  @Get()
  feed(@Req() req: any, @Query() query: PrayerFeedQueryDto) {
    return this.prayersService.feed(req.user.userId, pageOf(query.page), limitOf(query.limit), query);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  create(@Req() req: any, @Body() dto: CreatePrayerRequestDto) {
    return this.prayersService.create(req.user.userId, dto);
  }

  @Get('needing-prayer')
  needingPrayer(@Req() req: any) {
    return this.prayersService.needingPrayer(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.findOne(id, req.user.userId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdatePrayerRequestDto) {
    return this.prayersService.update(id, req.user.userId, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.remove(id, req.user.userId);
  }

  @Post(':id/pray')
  markPrayed(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.markPrayed(id, req.user.userId);
  }

  @Post(':id/answered')
  markAnswered(@Param('id') id: string, @Req() req: any, @Body() dto: AnswerPrayerDto) {
    return this.prayersService.markAnswered(id, req.user.userId, dto);
  }

  @Delete(':id/answered')
  unmarkAnswered(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.unmarkAnswered(id, req.user.userId);
  }

  @Post(':id/like')
  like(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.like(id, req.user.userId);
  }

  @Delete(':id/like')
  unlike(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.unlike(id, req.user.userId);
  }

  @Delete(':id/comments/:commentId')
  removeComment(@Param('id') id: string, @Param('commentId') commentId: string, @Req() req: any) {
    return this.prayersService.removeComment(id, commentId, req.user.userId);
  }

  @Get(':id/comments')
  listComments(@Param('id') id: string, @Req() req: any) {
    return this.prayersService.listComments(id, req.user.userId);
  }

  @Post(':id/comments')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  addComment(@Param('id') id: string, @Req() req: any, @Body() dto: CreateCommentDto) {
    return this.prayersService.addComment(id, req.user.userId, dto);
  }
}
