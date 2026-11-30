import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
/** Route Guest được truy cập (xem bản đồ, quán, feedback đã duyệt) */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
