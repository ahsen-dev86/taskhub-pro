import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Every route requires a valid access token by default (the JWT guard is
 * global). Mark the few exceptions, like login, with @Public().
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
