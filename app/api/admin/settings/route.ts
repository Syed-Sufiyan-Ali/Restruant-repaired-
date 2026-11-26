import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma/client";
import { ok, validationError, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

const DEFAULT_SETTINGS = {
  id: "default",
  restaurantName: "Pizza Town",
  tagline: "Sukkur's Favourite Pizza Destination",
  phone: "0331-5633133",
  secondaryPhone: "071-5633138",
  email: "pizzatownsukkur1@gmail.com",
  address: "Military Road Near Public School, Sukkur, Sindh 65200",
  deliveryFee: 0,
  freeDeliveryThreshold: 500,
  taxRate: 5,
  openingHours: "Mon–Sat: 12:00 PM – 1:00 AM · Sun: 10:00 AM – 12:00 AM",
  announcementBanner: "Free delivery on all orders above Rs. 500 — Call us at 0331-5633133",
  acceptingOrders: true,
  acceptingReservations: true,
};

const SettingsSchema = z.object({
  restaurantName: z.string().min(2).max(100),
  tagline: z.string().min(2).max(150),
  phone: z.string().min(5).max(30),
  secondaryPhone: z.string().max(30),
  email: z.string().email(),
  address: z.string().min(5).max(250),
  deliveryFee: z.number().min(0),
  freeDeliveryThreshold: z.number().min(0),
  taxRate: z.number().min(0).max(50),
  openingHours: z.string().min(3).max(200),
  announcementBanner: z.string().max(250),
  acceptingOrders: z.boolean(),
  acceptingReservations: z.boolean(),
});

export async function GET(req: NextRequest) {
  const { error } = await requireRole(req, ["SUPER_ADMIN", "ADMIN"]);
  if (error) return error;

  try {
    const existing = await prisma.storeSetting.findUnique({ where: { id: "default" } });
    if (!existing) return ok(DEFAULT_SETTINGS);
    return ok({
      ...existing,
      deliveryFee: Number(existing.deliveryFee),
      freeDeliveryThreshold: Number(existing.freeDeliveryThreshold),
      taxRate: Number(existing.taxRate),
    });
  } catch {
    return ok(DEFAULT_SETTINGS);
  }
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireRole(req, ["SUPER_ADMIN"]);
  if (error) return error;

  try {
    const parsed = SettingsSchema.partial().safeParse(await req.json());
    if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

    const updated = await prisma.storeSetting.upsert({
      where: { id: "default" },
      create: { ...DEFAULT_SETTINGS, ...parsed.data },
      update: parsed.data,
    });

    return ok(
      {
        ...updated,
        deliveryFee: Number(updated.deliveryFee),
        freeDeliveryThreshold: Number(updated.freeDeliveryThreshold),
        taxRate: Number(updated.taxRate),
      },
      "Settings saved successfully"
    );
  } catch (e) {
    return serverError("Failed to save settings", e);
  }
}
