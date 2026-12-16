import { prisma } from "../lib/prisma.js";
import { uploadFile } from "../lib/storage.js";
import { publishEvent } from "../lib/events.js";

function csvCell(value: string | number) {
  let s = String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export async function exportCsv(exportId: string) {
  const exp = await prisma.export.findUnique({ where: { id: exportId } });
  if (!exp) return "export không còn tồn tại, bỏ qua";
  if (exp.status === "done") return "đã xuất trước đó, bỏ qua";

  await prisma.export.update({ where: { id: exportId }, data: { status: "processing" } });

  const expenses = await prisma.expense.findMany({
    where: {
      userId: exp.userId,
      date: { gte: new Date(`${exp.year}-01-01`), lt: new Date(`${exp.year + 1}-01-01`) },
    },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });

  const lines = [
    "id,date,category,amount",
    ...expenses.map((e) =>
      [e.id, e.date.toISOString().slice(0, 10), e.category, Number(e.amount)].map(csvCell).join(","),
    ),
  ];
  const csv = "﻿" + lines.join("\n") + "\n";

  const fileKey = `exports/${exp.userId}/${exp.id}.csv`;
  await uploadFile(fileKey, csv, "text/csv; charset=utf-8");

  await prisma.export.update({
    where: { id: exportId },
    data: { status: "done", fileKey, finishedAt: new Date() },
  });
  await publishEvent(exp.userId, "export.done", { id: exp.id, year: exp.year });
  return `${expenses.length} dòng → ${fileKey}`;
}

export async function markExportFailed(exportId: string, error: string) {
  const exp = await prisma.export.update({
    where: { id: exportId },
    data: { status: "failed", error, finishedAt: new Date() },
  });
  await publishEvent(exp.userId, "export.failed", { id: exp.id, year: exp.year, error });
}
