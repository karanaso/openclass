import { Queue } from "bullmq";
import { getEnv } from "@/lib/env";
import { getRedis } from "./redis";
import { getRequestTenantId } from "./db";

export const LESSON_QUEUE = "lesson-pipeline";

export type PipelineStage = "extract" | "generate";

export type PipelineJob = {
  tenantId?: string;
  lessonId: string;
  stage: PipelineStage;
  version: number;
  locale?: "el" | "en";
  runId?: string;
};

let queue: Queue<PipelineJob> | null = null;

export function getLessonQueue(): Queue<PipelineJob> {
  if (!queue) {
    queue = new Queue<PipelineJob>(LESSON_QUEUE, {
      connection: getRedis(),
      defaultJobOptions: {
        removeOnComplete: 200,
        removeOnFail: 1000,
      },
    });
  }
  return queue;
}

export function jobIdFor(input: PipelineJob): string {
  const tenantPrefix = input.tenantId && input.tenantId !== "main" ? `${input.tenantId}-` : "";
  return `${tenantPrefix}${input.lessonId}-${input.stage}-${input.version}${
    input.locale ? `-${input.locale}` : ""
  }${input.runId ? `-${input.runId}` : ""}`;
}

export async function enqueueStage(input: PipelineJob, delayMs = 0): Promise<void> {
  const env = getEnv();
  const tenantId = input.tenantId ?? (await getRequestTenantId());
  const job = { ...input, tenantId };
  await getLessonQueue().add(input.stage, job, {
    jobId: jobIdFor(job),
    attempts: env.GENERATION_MAX_ATTEMPTS,
    backoff: { type: "exponential", delay: 2000 },
    delay: delayMs,
  });
}

export async function removeJobsForLesson(
  lessonId: string,
  version: number,
  tenantId?: string,
): Promise<void> {
  const tenant = tenantId ?? (await getRequestTenantId());
  const queueInstance = getLessonQueue();
  const jobs = await queueInstance.getJobs(["waiting", "delayed", "paused", "prioritized", "active"], 0, -1, false);
  await Promise.all(
    jobs
      .filter(
        (job) =>
          job?.data?.lessonId === lessonId &&
          job.data.version === version &&
          (job.data.tenantId ?? "main") === tenant,
      )
      .map(async (job) => {
        try {
          if (job) await job.remove();
        } catch {
          // An active job cannot be removed; its processor will observe the cancelled status.
        }
      }),
  );
}

export async function closeLessonQueue(): Promise<void> {
  if (queue) {
    await queue.close();
    queue = null;
  }
}
