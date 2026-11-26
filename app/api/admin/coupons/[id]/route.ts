import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma/client";
import { ok, notFound, validationError, serverError, noContent } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string }> };

const PatchCouponSchema = z.object({
  code: z.string().min(2).max(30).transform((v) => v.trim().toUpperCase()).optional(),
  type: z.enum(["PERCENTAGE", "FLAT"]).optional(),
  value: z.number().positive().optional(),
  minOrderAmount: z.number().min(0).optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().nullable().optional(),
});

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) return notFound("Coupon not found");

    const parsed = PatchCouponSchema.safeParse(await req.json());
    if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

    const data: any = { ...parsed.data };
    if ("expiresAt" in parsed.data) {
      data.expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
    }

    const updated = await prisma.coupon.update({
      where: { id },
      data,
      include: { _count: { select: { orders: true } } },
    });

    return ok({
      ...updated,
      value: Number(updated.value),
      minOrderAmount: Number(updated.minOrderAmount),
    });
  } catch (e) {
    return serverError("Failed to update coupon", e);
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN"]);
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) return notFound("Coupon not found");

    await prisma.coupon.delete({ where: { id } });
    return noContent();
  } catch (e) {
    return serverError("Failed to delete coupon", e);
  }
}
