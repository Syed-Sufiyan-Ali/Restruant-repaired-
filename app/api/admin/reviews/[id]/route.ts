import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma/client";
import { ok, notFound, validationError, serverError, noContent } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string }> };

const PatchReviewSchema = z.object({
  isApproved: z.boolean(),
});

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing) return notFound("Review not found");

    const parsed = PatchReviewSchema.safeParse(await req.json());
    if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

    const updated = await prisma.review.update({
      where: { id },
      data: { isApproved: parsed.data.isApproved },
      include: {
        user: { select: { id: true, name: true, email: true } },
        menuItem: { select: { id: true, name: true, slug: true } },
      },
    });

    return ok(updated);
  } catch (e) {
    return serverError("Failed to update review", e);
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing) return notFound("Review not found");

    await prisma.review.delete({ where: { id } });
    return noContent();
  } catch (e) {
    return serverError("Failed to delete review", e);
  }
}
