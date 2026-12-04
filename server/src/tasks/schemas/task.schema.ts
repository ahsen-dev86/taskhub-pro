import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { TaskPriority, TaskStatus } from '../../common/enums';

export type TaskDocument = HydratedDocument<Task>;

@Schema({ timestamps: true })
export class Task {
  @Prop({ required: true })
  orgId!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  ownerId!: Types.ObjectId;

  @Prop({ required: true, trim: true, minlength: 1, maxlength: 200 })
  title!: string;

  @Prop({
    type: String,
    enum: Object.values(TaskStatus),
    default: TaskStatus.Todo,
  })
  status!: TaskStatus;

  @Prop({
    type: String,
    enum: Object.values(TaskPriority),
    default: TaskPriority.Medium,
  })
  priority!: TaskPriority;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: Date, default: null })
  dueDate!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const TaskSchema = SchemaFactory.createForClass(Task);

// --- Indexes -------------------------------------------------------------
// Required by the spec. `_id` is appended to the first one because the
// cursor sorts by (updatedAt, _id); without it Mongo would sort in memory.
TaskSchema.index({ orgId: 1, updatedAt: -1, _id: -1 });
TaskSchema.index({ orgId: 1, status: 1, priority: 1 });
TaskSchema.index({ title: 'text' });

// Additions: "mine" scope filters by owner, and admin "all" scope has no
// orgId, so each gets an index that matches its sort.
TaskSchema.index({ ownerId: 1, updatedAt: -1, _id: -1 });
TaskSchema.index({ updatedAt: -1, _id: -1 });
