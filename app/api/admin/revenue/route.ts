import { NextRequest } from "next/server";
import prisma from "@/lib/prisma/client";
import { ok, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;

  try {
    const rangeParam = new URL(req.url).searchParams.get("range");
    const days = rangeParam === "30d" ? 30 : 7;

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const orders = await prisma.order.findMany({
      where: {
        createdAt: { gte: start },
        status: { not: "CANCELLED" },
      },
      select: {
        createdAt: true,
        totalAmount: true,
      },
    });

    const buckets = new Map<string, { revenue: number; orders: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      buckets.set(key, { revenue: 0, orders: 0 });
    }

    for (const o of orders) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.revenue += Number(o.totalAmount);
        bucket.orders += 1;
      }
    }

    const points = Array.from(buckets.entries()).map(([date, vals]) => ({
      date,
      revenue: Math.round(vals.revenue),
      orders: vals.orders,
    }));

    return ok(points);
  } catch (e) {
    return serverError("Failed to fetch revenue data", e);
  }
}
