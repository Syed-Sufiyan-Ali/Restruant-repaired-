import { NextRequest } from "next/server";
import prisma, { isDatabaseConfigured } from "@/lib/prisma/client";
import { categories as fallbackCategories, products as fallbackProducts } from "@/lib/data";
import { CategorySchema } from "@/lib/validators/menu";
import { ok, created, validationError, serverError } from "@/lib/api/response";
import { requireRole } from "@/lib/auth/middleware";

export async function GET(req: NextRequest) {
  try {
    if (!isDatabaseConfigured) {
      const cats = fallbackCategories.map((c, idx) => ({
        id: c.id,
        name: c.name,
        slug: c.id,
        description: c.description,
        imageUrl: c.image,
        isActive: true,
        sortOrder: idx + 1,
        _count: {
          menuItems: fallbackProducts.filter((p) => p.category === c.id).length,
        },
      }));
      return ok(cats);
    }

    const showAll = new URL(req.url).searchParams.get("all") === "true";
    const cats = await prisma.category.findMany({
      where: showAll ? undefined : { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { menuItems: true } } },
    });
    return ok(cats);
  } catch (e) {
    return serverError("Failed to fetch categories", e);
  }
}

export async function POST(req: NextRequest) {
  const { error } = await requireRole(req, ["ADMIN", "SUPER_ADMIN", "MANAGER"]);
  if (error) return error;
  try {
    const parsed = CategorySchema.safeParse(await req.json());
    if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
    const cat = await prisma.category.create({
      data: parsed.data,
      include: { _count: { select: { menuItems: true } } },
    });
    return created(cat);
  } catch (e) {
    return serverError("Failed to create category", e);
  }
}