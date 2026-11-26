import prisma, { isDatabaseConfigured } from "@/lib/prisma/client";
import { ok } from "@/lib/api/response";

const DEFAULT_PUBLIC_SETTINGS = {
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

export async function GET() {
  if (!isDatabaseConfigured) {
    return ok(DEFAULT_PUBLIC_SETTINGS);
  }
  try {
    const s = await prisma.storeSetting.findUnique({ where: { id: "default" } });
    if (!s) return ok(DEFAULT_PUBLIC_SETTINGS);
    return ok({
      restaurantName: s.restaurantName,
      tagline: s.tagline,
      phone: s.phone,
      secondaryPhone: s.secondaryPhone,
      email: s.email,
      address: s.address,
      deliveryFee: Number(s.deliveryFee),
      freeDeliveryThreshold: Number(s.freeDeliveryThreshold),
      taxRate: Number(s.taxRate),
      openingHours: s.openingHours,
      announcementBanner: s.announcementBanner,
      acceptingOrders: s.acceptingOrders,
      acceptingReservations: s.acceptingReservations,
    });
  } catch {
    return ok(DEFAULT_PUBLIC_SETTINGS);
  }
}
