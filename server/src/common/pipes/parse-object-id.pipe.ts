import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { Types } from 'mongoose';

/** 400 for ids that aren't valid ObjectIds, before they reach Mongo. */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (
      !Types.ObjectId.isValid(value) ||
      String(new Types.ObjectId(value)) !== value
    ) {
      throw new BadRequestException(`"${value}" is not a valid id`);
    }
    return value;
  }
}
