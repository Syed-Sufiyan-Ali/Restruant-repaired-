import { NextRequest } from "next/server";
import prisma from "@/lib/prisma/client";
import { ok, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") ?? 20)));

    const [users, guestOrders] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          createdAt: true,
          orders: {
            select: {
              totalAmount: true,
              status: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.findMany({
        where: { userId: null },
        select: {
          guestName: true,
          guestPhone: true,
          totalAmount: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const registeredCustomers = users.map((u: any) => {
      const validOrders = u.orders.filter((o: any) => o.status !== "CANCELLED");
      const totalSpent = validOrders.reduce((s: number, o: any) => s + Number(o.totalAmount), 0);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        isGuest: false,
        totalOrders: u.orders.length,
        totalSpent: Math.round(totalSpent),
        lastOrderAt: u.orders[0]?.createdAt ?? null,
        createdAt: u.createdAt,
      };
    });

    // Aggregate guest orders by phone (or name)
    const guestMap = new Map<string, any>();
    for (const o of guestOrders) {
      const key = o.guestPhone || o.guestName || "unknown-guest";
      const existing = guestMap.get(key);
      const addSpent = o.status !== "CANCELLED" ? Number(o.totalAmount) : 0;
      if (!existing) {
        guestMap.set(key, {
          id: `guest:${encodeURIComponent(key)}`,
          name: o.guestName || "Guest Customer",
          email: null,
          phone: o.guestPhone ?? null,
          role: "GUEST",
          isActive: true,
          isGuest: true,
          totalOrders: 1,
          totalSpent: Math.round(addSpent),
          lastOrderAt: o.createdAt,
          createdAt: o.createdAt,
        });
      } else {
        existing.totalOrders += 1;
        existing.totalSpent += Math.round(addSpent);
        if (new Date(o.createdAt) > new Date(existing.lastOrderAt)) {
          existing.lastOrderAt = o.createdAt;
        }
      }
    }

    let combined = [...registeredCustomers, ...Array.from(guestMap.values())];

    if (search) {
      combined = combined.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          (c.email && c.email.toLowerCase().includes(search)) ||
          (c.phone && c.phone.toLowerCase().includes(search))
      );
    }

    const total = combined.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const items = combined.slice((page - 1) * pageSize, page * pageSize);

    return ok({
      items,
      page,
      limit: pageSize,
      total,
      totalPages,
    });
  } catch (e) {
    return serverError("Failed to fetch customers", e);
  }
}
