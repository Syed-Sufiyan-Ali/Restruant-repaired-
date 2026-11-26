import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma/client";
import { ok, created, validationError, conflict, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

const CouponSchema = z.object({
  code: z.string().min(2).max(30).transform((v) => v.trim().toUpperCase()),
  type: z.enum(["PERCENTAGE", "FLAT"]),
  value: z.number().positive(),
  minOrderAmount: z.number().min(0).default(0),
  maxUses: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
  expiresAt: z.string().nullable().optional(),
});

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;

  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { orders: true } } },
    });

    return ok(
      coupons.map((c: any) => ({
        ...c,
        value: Number(c.value),
        minOrderAmount: Number(c.minOrderAmount),
      }))
    );
  } catch (e) {
    return serverError("Failed to fetch coupons", e);
  }
}

export async function POST(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = CouponSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

    const existing = await prisma.coupon.findUnique({ where: { code: parsed.data.code } });
    if (existing) return conflict(`Coupon "${parsed.data.code}" already exists.`);

    const coupon = await prisma.coupon.create({
      data: {
        code: parsed.data.code,
        type: parsed.data.type,
        value: parsed.data.value,
        minOrderAmount: parsed.data.minOrderAmount,
        maxUses: parsed.data.maxUses ?? null,
        isActive: parsed.data.isActive,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      },
      include: { _count: { select: { orders: true } } },
    });

    return created({
      ...coupon,
      value: Number(coupon.value),
      minOrderAmount: Number(coupon.minOrderAmount),
    });
  } catch (e) {
    return serverError("Failed to create coupon", e);
  }
}
