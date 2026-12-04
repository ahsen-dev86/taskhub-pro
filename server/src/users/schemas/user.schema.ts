import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Role } from '../../common/enums';

export type UserDocument = HydratedDocument<User>;

// Users are never edited in this app, so only createdAt is tracked.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  // select: false keeps the hash out of every query unless asked for explicitly.
  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({
    type: [String],
    enum: Object.values(Role),
    default: [Role.User],
  })
  roles!: Role[];

  // The spec has no Org model, so orgs are identified by a slug ("orgA").
  @Prop({ required: true, index: true })
  orgId!: string;

  createdAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
