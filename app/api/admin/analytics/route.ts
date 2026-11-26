import { NextRequest } from "next/server";
import prisma from "@/lib/prisma/client";
import { ok, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;

  try {
    const rangeParam = new URL(req.url).searchParams.get("range");
    const days = rangeParam === "30d" ? 30 : 7;

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const orders = await prisma.order.findMany({
      where: { createdAt: { gte: start } },
      select: {
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        type: true,
        totalAmount: true,
        createdAt: true,
      },
    });

    const nonCancelled = orders.filter((o: any) => o.status !== "CANCELLED");
    const totalRevenue = nonCancelled.reduce((s: number, o: any) => s + Number(o.totalAmount), 0);
    const totalOrders = orders.length;
    const deliveredCount = orders.filter((o: any) => o.status === "DELIVERED").length;
    const avgOrderValue = nonCancelled.length > 0 ? Math.round(totalRevenue / nonCancelled.length) : 0;
    const completionRate = totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;

    // Daily buckets
    const buckets = new Map<string, { revenue: number; orders: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      buckets.set(d.toISOString().slice(0, 10), { revenue: 0, orders: 0 });
    }
    for (const o of nonCancelled) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const b = buckets.get(key);
      if (b) {
        b.revenue += Number(o.totalAmount);
        b.orders += 1;
      }
    }

    const statusCounts: Record<string, number> = {};
    const paymentCounts: Record<string, { count: number; revenue: number }> = {};
    const typeCounts: Record<string, number> = {};

    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
      typeCounts[o.type] = (typeCounts[o.type] ?? 0) + 1;
      if (o.status !== "CANCELLED") {
        const pm = o.paymentMethod || "cod";
        if (!paymentCounts[pm]) paymentCounts[pm] = { count: 0, revenue: 0 };
        paymentCounts[pm].count += 1;
        paymentCounts[pm].revenue += Number(o.totalAmount);
      }
    }

    return ok({
      range: `${days}d`,
      summary: {
        totalRevenue: Math.round(totalRevenue),
        totalOrders,
        avgOrderValue,
        completionRate,
      },
      revenueSeries: Array.from(buckets.entries()).map(([date, v]) => ({
        date,
        revenue: Math.round(v.revenue),
        orders: v.orders,
      })),
      statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
      paymentBreakdown: Object.entries(paymentCounts).map(([method, v]) => ({
        method,
        count: v.count,
        revenue: Math.round(v.revenue),
      })),
      typeBreakdown: Object.entries(typeCounts).map(([type, count]) => ({ type, count })),
    });
  } catch (e) {
    return serverError("Failed to fetch analytics", e);
  }
}
