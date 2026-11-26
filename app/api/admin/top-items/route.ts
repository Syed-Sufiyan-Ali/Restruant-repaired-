import { NextRequest } from "next/server";
import prisma from "@/lib/prisma/client";
import { ok, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;

  try {
    const limit = Math.min(20, Math.max(1, Number(new URL(req.url).searchParams.get("limit") ?? 5)));

    const items = await prisma.orderItem.groupBy({
      by: ["menuItemId"],
      where: {
        order: {
          status: { not: "CANCELLED" },
        },
      },
      _sum: {
        quantity: true,
        totalPrice: true,
      },
      orderBy: {
        _sum: {
          quantity: "desc",
        },
      },
      take: limit,
    });

    const ids = items.map((i: { menuItemId: string }) => i.menuItemId);
    const menuItems = await prisma.menuItem.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        images: { where: { isPrimary: true }, take: 1, select: { url: true } },
      },
    });

    const map = new Map(menuItems.map((m: any) => [m.id, m]));

    const result = items.map((row: any) => {
      const meta: any = map.get(row.menuItemId);
      return {
        id: row.menuItemId,
        name: meta?.name ?? "Unknown Item",
        unitsSold: Number(row._sum.quantity ?? 0),
        revenue: Number(row._sum.totalPrice ?? 0),
        image: meta?.images?.[0]?.url,
      };
    });

    return ok(result);
  } catch (e) {
    return serverError("Failed to fetch top selling items", e);
  }
}
