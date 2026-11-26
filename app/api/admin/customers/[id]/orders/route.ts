import { NextRequest } from "next/server";
import prisma from "@/lib/prisma/client";
import { ok, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;
  const { id } = await params;

  try {
    const decoded = decodeURIComponent(id);
    const where: any = decoded.startsWith("guest:")
      ? {
          userId: null,
          OR: [
            { guestPhone: decoded.slice(6) },
            { guestName: decoded.slice(6) },
          ],
        }
      : { userId: decoded };

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        items: {
          include: {
            menuItem: { select: { id: true, name: true } },
            size: { select: { id: true, label: true } },
          },
        },
        timeline: { orderBy: { createdAt: "asc" } },
      },
    });

    return ok(
      orders.map((o: any) => ({
        ...o,
        subtotal: Number(o.subtotal),
        discountAmount: Number(o.discountAmount),
        deliveryFee: Number(o.deliveryFee),
        taxAmount: Number(o.taxAmount),
        totalAmount: Number(o.totalAmount),
      }))
    );
  } catch (e) {
    return serverError("Failed to fetch customer orders", e);
  }
}
