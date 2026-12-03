import { IsInt, Max, Min, IsIn, IsOptional, IsString } from 'class-validator';

export class ReviewDeclarationDto {
  @IsIn(['receive', 'approve', 'reject', 'supplement'])
  action!: 'receive' | 'approve' | 'reject' | 'supplement';

  @IsOptional() @IsString() note?: string;

  // Điểm cộng khi xác minh khai báo ngoài Khoa (không gắn hoạt động nên cán bộ nhập). 0-20.
  @IsOptional() @IsInt() @Min(0) @Max(20) points?: number;
}
