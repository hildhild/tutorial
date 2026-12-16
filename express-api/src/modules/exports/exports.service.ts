import { prisma } from "../../lib/prisma.js";
import { exportQueue } from "../../lib/queue.js";
import { HttpError } from "../../lib/http-error.js";
import { downloadUrl } from "../../lib/storage.js";

export const exportsService = {
  async create(userId: number, year: number) {
    const exp = await prisma.export.create({ data: { userId, year } });
    await exportQueue.add("csv", { exportId: exp.id }, { jobId: exp.id });
    return { id: exp.id, status: exp.status };
  },

  async get(userId: number, id: string) {
    const exp = await prisma.export.findFirst({ where: { id, userId } });
    if (!exp) throw new HttpError(404, "Không tìm thấy yêu cầu xuất file");

    return {
      id: exp.id,
      year: exp.year,
      status: exp.status,
      error: exp.error,
      createdAt: exp.createdAt,
      finishedAt: exp.finishedAt,
      downloadUrl: exp.fileKey
        ? await downloadUrl(exp.fileKey, `chi-tieu-${exp.year}.csv`)
        : null,
    };
  },
};
