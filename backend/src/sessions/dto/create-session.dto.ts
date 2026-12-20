import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateSessionDto {
  @ApiProperty({ description: 'CourseModule id (see GET /api/modules)' })
  @IsString()
  @IsNotEmpty()
  moduleId: string;

  @ApiProperty({ example: 'Lecture 4: Subnetting' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @ApiProperty({ description: 'Classroom latitude', example: 6.9271 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ description: 'Classroom longitude', example: 79.8612 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @ApiPropertyOptional({ description: 'Geofence radius in meters', default: 100 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(5000)
  radiusMeters?: number;
}
