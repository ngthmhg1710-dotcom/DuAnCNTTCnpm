import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ActivitiesService } from './activities.service';
import { CreateActivityDto, SetActivityVisibilityDto, UpdateActivityDto } from './dto/activity.dto';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@prisma/client';

@Controller('activities')
@UseGuards(SessionAuthGuard, RolesGuard)
export class ActivitiesController {
  constructor(private service: ActivitiesService) {}

  // Sinh viên chỉ thấy hoạt động đã công bố và chưa bị ẩn; cán bộ/admin thấy cả nháp lẫn hoạt động ẩn.
  @Get() list(@Req() req: any) {
    return this.service.list(req.user.role === Role.STUDENT);
  }

  @Get(':id') detail(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.service.detail(id, req.user.role === Role.STUDENT);
  }

  @Post()
  @Roles(Role.STAFF, Role.ADMIN)
  create(@Body() dto: CreateActivityDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Role.STAFF, Role.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateActivityDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/visibility')
  @Roles(Role.STAFF, Role.ADMIN)
  setVisibility(@Param('id', ParseIntPipe) id: number, @Body() dto: SetActivityVisibilityDto) {
    return this.service.setHidden(id, dto.hidden);
  }

  @Delete(':id')
  @Roles(Role.STAFF, Role.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
