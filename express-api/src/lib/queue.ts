import { Queue, type DefaultJobOptions } from "bullmq";
import { config } from "../config.js";

export const connection = { url: config.REDIS_URL };

const defaultJobOptions: DefaultJobOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 2000 },
  removeOnComplete: 1000,
  removeOnFail: 5000,
};

export type EmailJob = { userId: number };
export const emailQueue = new Queue<EmailJob>("email", { connection, defaultJobOptions });

export type ExportJob = { exportId: string };
export const exportQueue = new Queue<ExportJob>("export", { connection, defaultJobOptions });

export type SummaryJob = { userId?: number; month?: string };
export const summaryQueue = new Queue<SummaryJob>("summary", { connection, defaultJobOptions });
