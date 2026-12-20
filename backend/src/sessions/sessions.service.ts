import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceSession, Role } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { requireEnv } from '../common/env';
import { createQrToken, QR_TTL_SECONDS } from '../common/qr-token';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSessionDto } from './dto/create-session.dto';

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthUser, dto: CreateSessionDto): Promise<AttendanceSession> {
    const courseModule = await this.prisma.courseModule.findUnique({
      where: { id: dto.moduleId },
    });
    if (!courseModule) {
      throw new NotFoundException('Module not found');
    }
    return this.prisma.attendanceSession.create({
      data: {
        title: dto.title.trim(),
        moduleId: dto.moduleId,
        teacherId: user.id,
        lat: dto.lat,
        lng: dto.lng,
        radiusMeters: dto.radiusMeters ?? 100,
      },
    });
  }

  async findOne(
    user: AuthUser,
    id: string,
  ): Promise<AttendanceSession & { attendeeCount: number }> {
    const session = await this.findOwned(user, id);
    const attendeeCount = await this.prisma.attendanceRecord.count({
      where: { sessionId: session.id },
    });
    return { ...session, attendeeCount };
  }

  async getQrToken(
    user: AuthUser,
    id: string,
  ): Promise<{ token: string; expiresAt: string; ttlSeconds: number }> {
    const session = await this.findOwned(user, id);
    if (!session.active) {
      throw new ForbiddenException('Session is closed');
    }
    const { token, expiresAt } = createQrToken(session.id, requireEnv('QR_HMAC_SECRET'));
    return { token, expiresAt: new Date(expiresAt).toISOString(), ttlSeconds: QR_TTL_SECONDS };
  }

  listModules() {
    return this.prisma.courseModule.findMany({ orderBy: { code: 'asc' } });
  }

  /** Teachers may only access their own sessions; admins may access any. */
  private async findOwned(user: AuthUser, id: string): Promise<AttendanceSession> {
    const session = await this.prisma.attendanceSession.findUnique({ where: { id } });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    if (user.role !== Role.ADMIN && session.teacherId !== user.id) {
      throw new ForbiddenException('Not your session');
    }
    return session;
  }
}
