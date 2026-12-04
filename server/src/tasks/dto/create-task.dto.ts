import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { TaskPriority, TaskStatus } from '../../common/enums';
import { NormalizeTags, Trim } from './transforms';

/**
 * orgId and ownerId are NOT accepted: they come from the JWT. Because the
 * ValidationPipe rejects unknown fields, sending them is a 400.
 */
export class CreateTaskDto {
  @Trim()
  @IsString()
  @Length(1, 200)
  title!: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @NormalizeTags()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 30, { each: true })
  tags?: string[];

  /** ISO date string; send null on update to clear it. */
  @IsOptional()
  @IsISO8601()
  dueDate?: string | null;
}

export class UpdateTaskDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(1, 200)
  title?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @NormalizeTags()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 30, { each: true })
  tags?: string[];

  @IsOptional()
  @IsISO8601()
  dueDate?: string | null;
}
