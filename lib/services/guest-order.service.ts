import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma/client";
import { GuestOrderInput } from "@/lib/validators/guest-orders";

export async function createGuestOrder(input: GuestOrderInput) {
  const orderNumber = `PT${Date.now().toString().slice(-8)}`;

  let subtotal = 0;

  for (const item of input.items) {
    const extrasPerUnit = item.extras.reduce((s, e) => s + e.price, 0);
    subtotal += (item.sizePrice + extrasPerUnit) * item.quantity;
  }

  let discountAmount = 0;
  let couponId: string | undefined;

  if (input.couponCode) {
    const coupon = await prisma.coupon.findFirst({
      where: {
        code: input.couponCode.trim().toUpperCase(),
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    if (
      coupon &&
      (coupon.maxUses === null || coupon.usedCount < coupon.maxUses) &&
      subtotal >= Number(coupon.minOrderAmount)
    ) {
      couponId = coupon.id;
      discountAmount =
        coupon.type === "PERCENTAGE"
          ? Math.round((subtotal * Number(coupon.value)) / 100)
          : Math.min(Number(coupon.value), subtotal);
    }
  }

  const totalAmount = Math.max(0, subtotal - discountAmount);

  const order = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const createdOrder = await tx.order.create({
      data: {
        orderNumber,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        guestAddress: input.guestAddress,
        type: input.type ?? "DELIVERY",
        paymentMethod: input.paymentMethod,
        note: input.note,
        subtotal,
        discountAmount,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount,
        couponId,
        estimatedTime: "30-45 Minutes",
        status: "PENDING",
        items: {
          create: input.items.map((item) => {
            const extrasPerUnit = item.extras.reduce((s, e) => s + e.price, 0);
            const unitPrice = item.sizePrice + extrasPerUnit;
            return {
              menuItemId: item.productId,
              quantity: item.quantity,
              unitPrice,
              totalPrice: unitPrice * item.quantity,
              addons: {
                create: item.extras.map((extra) => ({
                  addonId: extra.id,
                  price: extra.price,
                })),
              },
            };
          }),
        },
        timeline: {
          create: {
            status: "PENDING",
            note: "Guest order placed",
          },
        },
      },
      include: {
        items: true,
        timeline: true,
      },
    });

    if (couponId) {
      await tx.coupon.update({
        where: { id: couponId },
        data: { usedCount: { increment: 1 } },
      });
    }

    return createdOrder;
  });

  return order;
}