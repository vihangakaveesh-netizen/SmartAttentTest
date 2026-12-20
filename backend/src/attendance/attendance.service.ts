import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { toCsv } from '../common/csv';
import { requireEnv } from '../common/env';
import { haversineMeters } from '../common/geo';
import { verifyQrToken } from '../common/qr-token';
import { PrismaService } from '../prisma/prisma.service';
import { ScanDto } from './dto/scan.dto';

export interface ScanResult {
  recorded: boolean;
  withinGeofence: boolean;
  distanceMeters: number;
  radiusMeters: number;
  message: string;
}

const TOKEN_ERRORS = {
  MALFORMED: 'QR code is not valid',
  BAD_SIGNATURE: 'QR code signature is invalid',
  EXPIRED: 'QR code has expired, scan the current code',
} as const;

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async scan(user: AuthUser, dto: ScanDto, ipAddress: string | undefined): Promise<ScanResult> {
    const verification = verifyQrToken(dto.token, requireEnv('QR_HMAC_SECRET'));
    if (!verification.valid) {
      throw new BadRequestException(TOKEN_ERRORS[verification.reason]);
    }

    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: verification.payload.sid },
    });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    if (!session.active) {
      throw new ForbiddenException('Session is closed');
    }

    const duplicate = await this.prisma.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId: user.id } },
    });
    if (duplicate) {
      throw new ConflictException('Attendance already recorded for this session');
    }

    const distanceMeters = Math.round(haversineMeters(session.lat, session.lng, dto.lat, dto.lng) * 10) / 10;
    if (distanceMeters > session.radiusMeters) {
      return {
        recorded: false,
        withinGeofence: false,
        distanceMeters,
        radiusMeters: session.radiusMeters,
        message: 'You are outside the classroom geofence',
      };
    }

    const reasons: string[] = [];
    const deviceId = dto.deviceId?.trim() || undefined;

    if (deviceId) {
      const sameDevice = await this.prisma.attendanceRecord.findMany({
        where: { sessionId: session.id, deviceId, studentId: { not: user.id } },
        select: { id: true },
      });
      if (sameDevice.length > 0) {
        reasons.push('Device used by multiple students');
        await this.prisma.attendanceRecord.updateMany({
          where: { id: { in: sameDevice.map((r) => r.id) } },
          data: { flaggedProxy: true, flagReason: 'Device used by multiple students' },
        });
      }
    }

    if (ipAddress) {
      const sameIp = await this.prisma.attendanceRecord.count({
        where: { sessionId: session.id, ipAddress, studentId: { not: user.id } },
      });
      if (sameIp + 1 > this.maxScansPerIp()) {
        reasons.push('Too many scans from one IP address');
      }
    }

    try {
      await this.prisma.attendanceRecord.create({
        data: {
          sessionId: session.id,
          studentId: user.id,
          lat: dto.lat,
          lng: dto.lng,
          distanceMeters,
          withinGeofence: true,
          flaggedProxy: reasons.length > 0,
          flagReason: reasons.length > 0 ? reasons.join('; ') : null,
          ipAddress: ipAddress ?? null,
          deviceId: deviceId ?? null,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Attendance already recorded for this session');
      }
      throw error;
    }

    return {
      recorded: true,
      withinGeofence: true,
      distanceMeters,
      radiusMeters: session.radiusMeters,
      message: 'Attendance recorded',
    };
  }

  /** Power BI friendly CSV. Teachers see their own sessions; admins see everything. */
  async exportCsv(user: AuthUser): Promise<string> {
    const records = await this.prisma.attendanceRecord.findMany({
      where: user.role === Role.ADMIN ? {} : { session: { teacherId: user.id } },
      include: {
        student: { select: { email: true, name: true } },
        session: { select: { title: true, module: { select: { code: true, name: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const headers = [
      'record_id',
      'session_id',
      'module_code',
      'module_name',
      'session_title',
      'student_email',
      'student_name',
      'scanned_at',
      'lat',
      'lng',
      'distance_meters',
      'within_geofence',
      'flagged_proxy',
      'flag_reason',
    ];
    const rows = records.map((r) => [
      r.id,
      r.sessionId,
      r.session.module.code,
      r.session.module.name,
      r.session.title,
      r.student.email,
      r.student.name,
      r.createdAt,
      r.lat,
      r.lng,
      r.distanceMeters,
      r.withinGeofence,
      r.flaggedProxy,
      r.flagReason,
    ]);
    return toCsv(headers, rows);
  }

  private maxScansPerIp(): number {
    const parsed = Number.parseInt(process.env.MAX_SCANS_PER_IP ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
  }
}
