import { Queue } from "bullmq";
import { config } from "../config.js";

export const connection = { url: config.REDIS_URL };

export type EmailJob = { userId: number };

export const emailQueue = new Queue<EmailJob>("email", {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});
