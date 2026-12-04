import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiErrors } from '../common/dto/error.response';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { BulkUpdateDto } from './dto/bulk-update.dto';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';
import { ListTasksQuery } from './dto/list-tasks.query';
import {
  BulkUpdateResultDto,
  TaskPageDto,
  TaskResponseDto,
} from './dto/task.response';
import { TasksService } from './tasks.service';

@ApiTags('tasks')
@ApiBearerAuth()
@ApiErrors(401)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ApiOperation({
    summary: 'List tasks (filters, search, cursor pagination)',
    description:
      'Scope: user = mine; manager = mine | org; admin = mine | org | all. ' +
      'Sorted by updatedAt desc, _id desc. List filters accept comma-separated values.',
  })
  @ApiOkResponse({ type: TaskPageDto })
  @ApiErrors(400, 403)
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListTasksQuery,
  ): Promise<TaskPageDto> {
    return this.tasks.list(user, query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a task owned by the caller' })
  @ApiCreatedResponse({ type: TaskResponseDto })
  @ApiErrors(400)
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateTaskDto,
  ): Promise<TaskResponseDto> {
    return this.tasks.create(user, dto);
  }

  // Declared before ':id' so "bulk" is never captured as an id.
  @Patch('bulk')
  @ApiOperation({
    summary: 'Set status and/or priority on many tasks (all-or-nothing)',
  })
  @ApiOkResponse({ type: BulkUpdateResultDto })
  @ApiErrors(400, 403)
  bulkUpdate(
    @CurrentUser() user: AuthUser,
    @Body() dto: BulkUpdateDto,
  ): Promise<BulkUpdateResultDto> {
    return this.tasks.bulkUpdate(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a task within your reach' })
  @ApiOkResponse({ type: TaskResponseDto })
  @ApiErrors(400, 404)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskResponseDto> {
    return this.tasks.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a task within your reach' })
  @ApiNoContentResponse()
  @ApiErrors(400, 404)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<void> {
    await this.tasks.remove(user, id);
  }
}
