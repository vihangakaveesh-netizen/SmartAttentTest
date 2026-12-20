import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ScanDto {
  @ApiProperty({ description: 'Signed payload read from the teacher QR code' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  token: string;

  @ApiProperty({ example: 6.9271 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ example: 79.8612 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @ApiPropertyOptional({ description: 'Stable per-browser identifier used for proxy detection' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  deviceId?: string;
}
