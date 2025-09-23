import { prisma } from "@/lib/prisma";
import BudgetClient from "@/components/BudgetClient";

export default async function BudgetPage() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() - 3, 1);

  const [categories, groups, transactions] = await Promise.all([
    (prisma as any).category.findMany({ orderBy: { name: "asc" }, include: { group: true } }),
    (prisma as any).categoryGroup.findMany({ orderBy: { order: "asc" } }).catch(() => []),
    (prisma as any).transaction.findMany({
      where: { account: { isVisible: { not: false } }, ts: { gte: from } },
      include: { account: true, category: true },
      orderBy: { ts: "desc" },
    }),
  ]);

  const initialRows = (transactions as Array<any>).map((t: any) => ({
    id: t.id,
    ts: (t.ts as Date).toISOString(),
    rawDescription: t.rawDescription,
    category: t.category?.name ?? "",
    categoryId: t.categoryId ?? null,
    amountCZK: t.amountCZK,
    accountName: t.account?.accountName,
  }));

  const initialCategories = (categories as Array<any>).map((c: any) => ({
    id: c.id,
    name: c.name,
    groupId: c.groupId ?? null,
    groupName: c.group?.name ?? null,
  }));

  const initialGroups = (groups as Array<any>).map((g: any) => ({ id: g.id, name: g.name, order: g.order }));

  const initialYear = now.getFullYear();
  const initialMonth = now.getMonth();

  return (
    <BudgetClient
      initialCategories={initialCategories}
      initialGroups={initialGroups}
      initialRows={initialRows}
      initialYear={initialYear}
      initialMonth={initialMonth}
    />
  );
}


