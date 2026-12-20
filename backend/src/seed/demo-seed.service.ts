import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

export const DEMO_ACCOUNTS: ReadonlyArray<{ email: string; name: string; role: Role }> = [
  { email: 'teacher@demo.smartattend.app', name: 'Demo Teacher', role: Role.TEACHER },
  { email: 'student@demo.smartattend.app', name: 'Demo Student', role: Role.STUDENT },
  { email: 'admin@demo.smartattend.app', name: 'Demo Admin', role: Role.ADMIN },
];

const DEMO_MODULES: ReadonlyArray<{ code: string; name: string }> = [
  { code: 'CS101', name: 'Introduction to Computing' },
  { code: 'IT202', name: 'Computer Networks' },
];

/** Creates demo users and modules at startup when DEMO_SEED_ENABLED=true. Idempotent. */
@Injectable()
export class DemoSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.DEMO_SEED_ENABLED !== 'true') {
      return;
    }
    const password = process.env.DEMO_PASSWORD;
    if (!password) {
      this.logger.warn('DEMO_SEED_ENABLED is true but DEMO_PASSWORD is not set; skipping seed');
      return;
    }
    try {
      const passwordHash = await bcrypt.hash(password, 10);
      for (const account of DEMO_ACCOUNTS) {
        await this.prisma.user.upsert({
          where: { email: account.email },
          update: {},
          create: { ...account, passwordHash },
        });
      }
      for (const courseModule of DEMO_MODULES) {
        await this.prisma.courseModule.upsert({
          where: { code: courseModule.code },
          update: {},
          create: courseModule,
        });
      }
      this.logger.log('Demo teacher, student, admin and modules are ready');
    } catch (error) {
      this.logger.error('Demo seed failed', error instanceof Error ? error.stack : String(error));
    }
  }
}
