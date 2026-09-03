import { Injectable } from '@nestjs/common';
import { TaskStatus } from '@flowdesk/shared';
@Injectable()
export class AppService {
  getHello(): string {
    const temp = TaskStatus.TODO;
    return temp;
  }
}
