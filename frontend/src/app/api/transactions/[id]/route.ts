import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// PUT /api/transactions/[id] - aktualizovat kategorii transakce
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { categoryId } = body;
    
    // categoryId může být string (ID kategorie) nebo null (pro odstranění kategorie)
    if (categoryId !== null && categoryId !== undefined && typeof categoryId !== 'string') {
      return NextResponse.json(
        { error: 'categoryId musí být string nebo null' },
        { status: 400 }
      );
    }
    
    // Zkontroluj, jestli transakce existuje
    const transaction = await prisma.transaction.findUnique({
      where: { id }
    });
    
    if (!transaction) {
      return NextResponse.json(
        { error: 'Transakce nenalezena' },
        { status: 404 }
      );
    }
    
    // Pokud je categoryId poskytnuto, zkontroluj jestli kategorie existuje
    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId }
      });
      
      if (!category) {
        return NextResponse.json(
          { error: 'Kategorie nenalezena' },
          { status: 404 }
        );
      }
    }
    
    // Aktualizuj transakci
    const updatedTransaction = await prisma.transaction.update({
      where: { id },
      data: { categoryId: categoryId || null },
      select: {
        id: true,
        ts: true,
        rawDescription: true,
        amountCZK: true,
        categoryId: true,
        category: {
          select: {
            name: true,
          },
        },
      },
    });
    
    // Vrať aktualizovanou transakci ve stejném formátu jako ostatní API
    const result = {
      id: updatedTransaction.id,
      ts: updatedTransaction.ts.toISOString(),
      rawDescription: updatedTransaction.rawDescription,
      category: updatedTransaction.category?.name || "Nezařazeno",
      categoryId: updatedTransaction.categoryId,
      amountCZK: updatedTransaction.amountCZK,
    };
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('Chyba při aktualizaci transakce:', error);
    return NextResponse.json(
      { error: 'Nepodařilo se aktualizovat transakci' },
      { status: 500 }
    );
  }
}

// PATCH /api/transactions/[id] - upravit vybrané vlastnosti transakce
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { ts, amountCZK, rawDescription, categoryId } = body as {
      ts?: string;
      amountCZK?: number;
      rawDescription?: string;
      categoryId?: string | null;
    };

    // Najdi transakci a ověř existenci
    const existing = await prisma.transaction.findUnique({ where: { id }, include: { category: true, account: true } });
    if (!existing) {
      return NextResponse.json({ error: "Transakce nenalezena" }, { status: 404 });
    }

    const data: any = {};

    // Kategorie lze měnit vždy (při null odpojit)
    if (body.hasOwnProperty("categoryId")) {
      if (categoryId !== null && categoryId !== undefined && typeof categoryId !== "string") {
        return NextResponse.json({ error: "categoryId musí být string nebo null" }, { status: 400 });
      }
      if (categoryId) {
        const category = await prisma.category.findUnique({ where: { id: categoryId } });
        if (!category) {
          return NextResponse.json({ error: "Kategorie nenalezena" }, { status: 404 });
        }
      }
      data.categoryId = categoryId ?? null;
    }

    // Úpravy částky, času a popisu povolit pouze pro manuální transakce (bez externalId)
    const isManual = !existing.externalId;
    if (!isManual && (body.hasOwnProperty("ts") || body.hasOwnProperty("amountCZK") || body.hasOwnProperty("rawDescription"))) {
      return NextResponse.json({ error: "Nelze měnit pole transakce synchronizované z banky" }, { status: 403 });
    }

    if (isManual) {
      if (body.hasOwnProperty("ts")) {
        if (ts && Number.isNaN(+new Date(ts))) {
          return NextResponse.json({ error: "Neplatné datum" }, { status: 400 });
        }
        data.ts = ts ? new Date(ts) : existing.ts;
      }
      if (body.hasOwnProperty("amountCZK")) {
        if (amountCZK !== undefined && !Number.isFinite(amountCZK)) {
          return NextResponse.json({ error: "amountCZK musí být číslo" }, { status: 400 });
        }
        if (typeof amountCZK === "number") {
          data.amountCZK = Math.round(amountCZK);
        }
      }
      if (body.hasOwnProperty("rawDescription")) {
        data.rawDescription = typeof rawDescription === "string" ? rawDescription : existing.rawDescription;
      }
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data,
      select: {
        id: true,
        ts: true,
        rawDescription: true,
        amountCZK: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    });

    return NextResponse.json({
      id: updated.id,
      ts: updated.ts.toISOString(),
      rawDescription: updated.rawDescription,
      category: updated.category?.name || "Nezařazeno",
      categoryId: updated.categoryId,
      amountCZK: updated.amountCZK,
    });
  } catch (error) {
    console.error("Chyba při PATCH /api/transactions/[id]", error);
    return NextResponse.json({ error: "Nepodařilo se upravit transakci" }, { status: 500 });
  }
}

// DELETE /api/transactions/[id] - smazat transakci (jen manuální)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const existing = await prisma.transaction.findUnique({ where: { id }, select: { id: true, externalId: true } });
    if (!existing) {
      return NextResponse.json({ error: "Transakce nenalezena" }, { status: 404 });
    }
    if (existing.externalId) {
      return NextResponse.json({ error: "Nelze smazat transakci synchronizovanou z banky" }, { status: 403 });
    }
    await prisma.transaction.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Chyba při DELETE /api/transactions/[id]", error);
    return NextResponse.json({ error: "Mazání transakce selhalo" }, { status: 500 });
  }
}