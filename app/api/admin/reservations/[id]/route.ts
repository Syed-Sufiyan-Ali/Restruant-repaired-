import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma/client";
import { ok, notFound, validationError, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string }> };

const PatchReservationSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]),
});

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await prisma.reservation.findUnique({ where: { id } });
    if (!existing) return notFound("Reservation not found");

    const parsed = PatchReservationSchema.safeParse(await req.json());
    if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

    const updated = await prisma.reservation.update({
      where: { id },
      data: { status: parsed.data.status },
      include: { user: { select: { email: true } } },
    });

    return ok({
      ...updated,
      email: updated.user?.email ?? null,
      notes: updated.note ?? null,
    });
  } catch (e) {
    return serverError("Failed to update reservation", e);
  }
}
