import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class TasksQueueService {
  private readonly logger = new Logger(TasksQueueService.name);
  private queue?: Queue;

  constructor() {
    const connectionString = process.env.REDIS_URL;
    if (connectionString) {
      this.queue = new Queue('tasks', { connection: { url: connectionString } as any });
      this.logger.log('BullMQ queue initialized');
    } else {
      this.logger.warn('REDIS_URL not set; BullMQ disabled (placeholder mode).');
    }
  }

  async enqueueBlueprintParsing(fileId: string) {
    if (!this.queue) {
      this.logger.log(`Queue disabled. Would enqueue blueprint parse for ${fileId}`);
      return { enqueued: false };
    }
    await this.queue.add('parse-blueprint', { fileId });
    return { enqueued: true };
  }

  async enqueueCompetitorFetch() {
    if (!this.queue) {
      this.logger.log('Queue disabled. Would enqueue competitor fetch');
      return { enqueued: false };
    }
    await this.queue.add('competitor-fetch', {});
    return { enqueued: true };
  }
}
