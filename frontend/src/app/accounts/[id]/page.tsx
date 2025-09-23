// app/accounts/[id]/page.tsx
import { notFound } from "next/navigation";
import AccountDetailClient from "../../../components/AccountDetailClient";
import { prisma } from "@/lib/prisma";
import { TxRow } from "@/types/transactions";
import { nowInCzechTimeZone } from "@/lib/dateUtils";

type Account = {
  id: string;
  provider: string;
  accountName: string;
  customName?: string | null;
  asOf: string; // ISO
  connectionId?: string | null;
  balanceCZK: number;
  // ... případně další pole (currency apod.)
};

export default async function AccountDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const account = await (prisma as any).account.findUnique({
    where: { id },
    select: {
      id: true,
      provider: true,
      accountName: true,
      customName: true,
      asOf: true,
      connectionId: true,
      isVisible: true,
      balanceCZK: true,
    },
  });

  if (!account || account.isVisible === false) {
    notFound();
  }

  const categories = await (prisma as any).category.findMany({ orderBy: { name: "asc" } });

  const accounts = await (prisma as any).account.findMany({
    where: { isVisible: { not: false } },
    select: { id: true, accountName: true, provider: true, customName: true },
    orderBy: [{ provider: "asc" }, { accountName: "asc" }],
  });

  const INITIAL_LIMIT = 50;
  const [txs, totalCount] = await Promise.all([
    (prisma as any).transaction.findMany({
      where: { accountId: id },
      include: { category: true },
      orderBy: { ts: "desc" },
      take: INITIAL_LIMIT,
      skip: 0,
    }),
    (prisma as any).transaction.count({ where: { accountId: id } })
  ]);

  const rows: TxRow[] = (txs as Array<any>).map((t: any) => ({
    id: t.id,
    ts: t.ts.toISOString(),
    rawDescription: t.rawDescription,
    category: t.category?.name ?? "",
    categoryId: t.categoryId ?? null,
    amountCZK: t.amountCZK,
  }));
  const initialHasMore = totalCount > rows.length;

  const accForClient: Account = {
    id: account.id,
    provider: account.provider,
    accountName: account.accountName,
    customName: account.customName,
    asOf: (account.asOf as Date).toISOString(),
    connectionId: account.connectionId,
    balanceCZK: account.balanceCZK,
  };

  const categoriesForClient = (categories as Array<any>).map((c: any) => ({ id: c.id, name: c.name }));

  const accountsForClient = (accounts as Array<any>).map((a: any) => ({
    id: a.id,
    accountName: a.accountName,
    provider: a.provider,
    customName: a.customName,
  }));

  // Načti obálky a poslední přesuny pro tento účet (server-side)
  const [envelopes, transfers] = await Promise.all([
    (prisma as any).envelope.findMany({ where: { accountId: id }, orderBy: { updatedAt: "desc" } }).catch(()=>[]),
    (prisma as any).envelopeTransfer.findMany({ where: { accountId: id }, orderBy: { ts: "desc" }, take: 30 }).catch(()=>[]),
  ]);
  const initialEnvelopes = (envelopes as Array<any>).map((e:any)=> ({ id: e.id, name: e.name, amountCZK: e.amountCZK }));
  const nameById = new Map(initialEnvelopes.map(e=> [e.id, e.name] as const));
  const initialTransferLog = (transfers as Array<any>).map((t:any)=> ({
    id: String(t.id),
    ts: (t.ts as Date).toISOString(),
    amountCZK: Number(t.amountCZK),
    note: String(t.note || ""),
    fromId: t.fromEnvelopeId ? String(t.fromEnvelopeId) : null,
    toId: t.toEnvelopeId ? String(t.toEnvelopeId) : null,
  }));

  const now = nowInCzechTimeZone();
  const initialYear = now.getFullYear();
  const initialMonth = now.getMonth();

  return (
    <AccountDetailClient
      account={accForClient}
      transactions={rows}
      categories={categoriesForClient}
      accounts={accountsForClient}
      initialEnvelopes={initialEnvelopes}
      initialTransferLog={initialTransferLog}
      initialYear={initialYear}
      initialMonth={initialMonth}
      initialHasMore={initialHasMore}
    />
  );
}
