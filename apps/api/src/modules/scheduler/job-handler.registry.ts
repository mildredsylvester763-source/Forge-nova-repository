// ============================================================================
// FILE: /apps/api/src/modules/scheduler/job-handler.registry.ts
// ============================================================================
// Modules register the function that runs for a given job name. Registering
// the same name twice is a programmer error and throws at boot, loudly -
// two modules silently fighting over one name would mean one of them never
// runs, and nobody would see why.

import { Injectable } from '@nestjs/common';

export interface JobContext {
  payload: Record<string, any>;
  jobId: string;
  attempt: number;
}

export type JobHandler = (context: JobContext) => Promise<void>;

@Injectable()
export class JobHandlerRegistry {
  private readonly handlers = new Map<string, JobHandler>();

  register(name: string, handler: JobHandler): void {
    if (!name || !name.trim()) {
      throw new Error('A job handler needs a non-empty name.');
    }
    if (this.handlers.has(name)) {
      throw new Error('A job handler named "' + name + '" is already registered.');
    }
    this.handlers.set(name, handler);
  }

  get(name: string): JobHandler | undefined {
    return this.handlers.get(name);
  }

  names(): string[] {
    return [...this.handlers.keys()].sort();
  }
}
