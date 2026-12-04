import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type RefreshTokenDocument = HydratedDocument<RefreshToken>;

/**
 * One row per issued refresh token. Only a SHA-256 hash of the token is
 * stored, so a database leak does not hand out usable tokens.
 *
 * SHA-256 (not bcrypt) is deliberate: refresh tokens are long random JWTs,
 * not low-entropy passwords, so a fast hash is safe and lets us look the
 * token up directly by its hash.
 *
 * Rotation: every /auth/refresh marks the presented token revoked and
 * issues a new one. If a revoked token is presented again, someone is
 * replaying a stolen token, so all of that user's tokens are revoked.
 */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class RefreshToken {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null })
  revokedAt!: Date | null;

  createdAt!: Date;
}

export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);

// TTL index: MongoDB deletes rows automatically once they expire.
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
