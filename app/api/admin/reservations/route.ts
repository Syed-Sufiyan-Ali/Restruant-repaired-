import { NextRequest } from "next/server";
import prisma from "@/lib/prisma/client";
import { ok, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const date = searchParams.get("date");
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") ?? 20)));

    const where: any = {};
    if (status) where.status = status;
    if (date) {
      const start = new Date(`${date}T00:00:00.000Z`);
      const end = new Date(`${date}T23:59:59.999Z`);
      where.date = { gte: start, lte: end };
    }
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.reservation.findMany({
        where,
        orderBy: [{ date: "desc" }, { time: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { email: true, name: true } },
        },
      }),
      prisma.reservation.count({ where }),
    ]);

    return ok({
      items: items.map((r: any) => ({
        ...r,
        email: r.user?.email ?? null,
        notes: r.note ?? null,
      })),
      page,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (e) {
    return serverError("Failed to fetch reservations", e);
  }
}
