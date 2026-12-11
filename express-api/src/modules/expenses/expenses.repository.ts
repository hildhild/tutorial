import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

export const expensesRepository = {
  create(data: Prisma.ExpenseUncheckedCreateInput) {
    return prisma.expense.create({ data });
  },

  findOwned(id: number, userId: number) {
    return prisma.expense.findFirst({ where: { id, userId } });
  },

  findManyAndCount(
    where: Prisma.ExpenseWhereInput,
    orderBy: Prisma.ExpenseOrderByWithRelationInput[],
    skip: number,
    take: number,
  ) {
    return Promise.all([
      prisma.expense.findMany({ where, orderBy, skip, take }),
      prisma.expense.count({ where }),
    ]);
  },

  update(id: number, data: Prisma.ExpenseUpdateInput) {
    return prisma.expense.update({ where: { id }, data });
  },

  delete(id: number) {
    return prisma.expense.delete({ where: { id } });
  },
};
