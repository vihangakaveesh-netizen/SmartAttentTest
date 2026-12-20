import { Body, Controller, Get, Ip, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser, CurrentUser } from '../common/auth-user';
import { AttendanceService, ScanResult } from './attendance.service';
import { ScanDto } from './dto/scan.dto';

@ApiTags('attendance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post('scan')
  @Roles(Role.STUDENT)
  scan(
    @CurrentUser() user: AuthUser,
    @Body() dto: ScanDto,
    @Ip() ip: string,
  ): Promise<ScanResult> {
    return this.attendance.scan(user, dto, ip || undefined);
  }

  @Get('export.csv')
  @Roles(Role.TEACHER, Role.ADMIN)
  async exportCsv(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const csv = await this.attendance.exportCsv(user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance-export.csv"');
    return csv;
  }
}
