export type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface CourseModule {
  id: string;
  code: string;
  name: string;
}

export interface AttendanceSession {
  id: string;
  title: string;
  moduleId: string;
  teacherId: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  active: boolean;
  createdAt: string;
  attendeeCount?: number;
}

export interface CreateSessionInput {
  moduleId: string;
  title: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface QrTokenResponse {
  token: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface ScanInput {
  token: string;
  lat: number;
  lng: number;
  deviceId?: string;
}

export interface ScanResult {
  recorded: boolean;
  withinGeofence: boolean;
  distanceMeters: number;
  radiusMeters: number;
  message: string;
}
