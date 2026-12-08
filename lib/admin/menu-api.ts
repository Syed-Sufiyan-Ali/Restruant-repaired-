import {
  adminCreateCategory,
  adminCreateMenuItem,
  adminDeleteCategory,
  adminDeleteMenuItem,
  adminFetchCategories,
  adminFetchMenuItem,
  adminFetchMenuItems,
  adminUpdateCategory,
  adminUpdateMenuItem,
  adminUploadMenuItemImage,
} from "@/lib/firebase/admin-service";

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  _count?: {
    menuItems: number;
  };
}

export interface MenuItemImage {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary: boolean;
}

export interface MenuItemSize {
  id: string;
  label: string;
  priceAddon: number;
  serves?: string | null;
  isDefault: boolean;
}

export interface MenuItemAddon {
  id: string;
  label: string;
  price: number | string;
  basePrice: number | string;
  priceAddon: number | string;
}

export interface MenuItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  basePrice: number;
  isAvailable: boolean;
  isFeatured: boolean;
  sortOrder: number;
  category: MenuCategory;
  categoryId: string;
  images?: MenuItemImage[];
  sizes?: MenuItemSize[];
  addons?: MenuItemAddon[];
  createdAt: string;
  updatedAt: string;
  tag?: string | null;
  ingredients?: Ingredient[];
  _count?: {
    reviews: number;
  };
}

export interface Ingredient {
  name: string;
}

export interface MenuItemsQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  featured?: boolean;
}

export function fetchCategories(includeInactive = false) {
  return adminFetchCategories(includeInactive);
}

export interface CategoryPayload {
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export function createCategory(payload: CategoryPayload) {
  return adminCreateCategory(payload);
}

export function updateCategory(id: string, payload: Partial<CategoryPayload>) {
  return adminUpdateCategory(id, payload);
}

export function deleteCategory(id: string) {
  return adminDeleteCategory(id);
}

export function fetchMenuItems(query: MenuItemsQuery = {}) {
  return adminFetchMenuItems(query);
}

export function fetchMenuItem(id: string) {
  return adminFetchMenuItem(id);
}

export interface MenuItemPayload {
  name: string;
  slug: string;
  description?: string;
  categoryId: string;
  basePrice: number;
  tag?: string;
  sortOrder?: number;
  isAvailable?: boolean;
  isFeatured?: boolean;
  sizes?: {
    label: string;
    priceAddon: number;
    serves?: string;
    isDefault?: boolean;
  }[];
  addons?: {
    label: string;
    price: number;
  }[];
  ingredients?: string[];
}

export function createMenuItem(payload: MenuItemPayload) {
  return adminCreateMenuItem(payload);
}

export function updateMenuItem(id: string, payload: Partial<MenuItemPayload>) {
  return adminUpdateMenuItem(id, payload);
}

export function deleteMenuItem(id: string) {
  return adminDeleteMenuItem(id);
}

export function toggleMenuItemAvailable(id: string, isAvailable: boolean) {
  return adminUpdateMenuItem(id, { isAvailable });
}

export function toggleMenuItemFeatured(id: string, isFeatured: boolean) {
  return adminUpdateMenuItem(id, { isFeatured });
}

export function uploadMenuItemImage(
  itemId: string,
  file: File,
  isPrimary?: boolean
): Promise<{ success: boolean; data?: MenuItemImage; message?: string }> {
  return adminUploadMenuItemImage(itemId, file, isPrimary);
}
