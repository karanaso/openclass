import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  added: [] as Array<{ name: string; data: unknown; opts: unknown }>,
  jobs: [] as Array<{ data: Record<string, unknown>; remove: ReturnType<typeof vi.fn> }>,
}));

vi.mock("bullmq", () => {
  class Queue {
    async add(name: string, data: unknown, opts: unknown) {
      mocks.added.push({ name, data, opts });
      return { id: "job" };
    }
    async getJobs() {
      return mocks.jobs;
    }
    async close() {}
  }
  return { Queue };
});

vi.mock("@/server/redis", () => ({ getRedis: () => ({}) }));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ GENERATION_MAX_ATTEMPTS: 3 }),
}));

import { closeLessonQueue, enqueueStage, jobIdFor, removeJobsForLesson } from "@/server/queue";

beforeEach(async () => {
  mocks.added = [];
  mocks.jobs = [];
  await closeLessonQueue();
});

describe("tenant-aware queue jobs", () => {
  it("includes the tenant in the deterministic job id", () => {
    const base = { lessonId: "lesson-1", stage: "generate" as const, version: 1 };
    expect(jobIdFor({ ...base, tenantId: "app1" })).not.toBe(jobIdFor({ ...base, tenantId: "app2" }));
    expect(jobIdFor({ ...base, tenantId: "app1" })).toContain("app1-lesson-1");
  });

  it("adds the tenant to the job payload and id", async () => {
    await enqueueStage({ tenantId: "app1", lessonId: "lesson-1", stage: "extract", version: 2 });
    expect(mocks.added).toHaveLength(1);
    expect(mocks.added[0].data).toMatchObject({ tenantId: "app1", lessonId: "lesson-1" });
    expect(mocks.added[0].opts).toMatchObject({ jobId: expect.stringContaining("app1-lesson-1") });
  });

  it("removes only jobs belonging to the requested tenant", async () => {
    const removeApp1 = vi.fn(async () => undefined);
    const removeApp2 = vi.fn(async () => undefined);
    mocks.jobs = [
      { data: { tenantId: "app1", lessonId: "lesson-1", version: 1 }, remove: removeApp1 },
      { data: { tenantId: "app2", lessonId: "lesson-1", version: 1 }, remove: removeApp2 },
    ];

    await removeJobsForLesson("lesson-1", 1, "app1");
    expect(removeApp1).toHaveBeenCalled();
    expect(removeApp2).not.toHaveBeenCalled();
  });
});
