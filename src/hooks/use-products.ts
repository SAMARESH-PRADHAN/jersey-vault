import { useEffect, useState } from "react";
import { callBackendApi, resolveMediaUrl } from "@/lib/api-client";
import { PRODUCTS } from "@/data/products";
import type { Product } from "@/types";

const PRODUCTS_CACHE_KEY = "jf_storefront_products_v1";
const DESIGN_OPTS_CACHE_KEY = "jf_storefront_design_opts_v1";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function readTimedCache<T>(key: string): { data: T; fresh: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; data: T };
    return { data: parsed.data, fresh: Date.now() - parsed.at < CACHE_TTL_MS };
  } catch {
    return null;
  }
}

function writeTimedCache<T>(key: string, data: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* ignore quota */
  }
}

let cachedProducts: Product[] | null = readTimedCache<Product[]>(PRODUCTS_CACHE_KEY)?.data ?? null;
const listeners = new Set<(products: Product[]) => void>();

function notify(products: Product[]) {
  cachedProducts = products;
  writeTimedCache(PRODUCTS_CACHE_KEY, products);
  listeners.forEach((fn) => fn(products));
}

// Convert backend product record to Storefront Product format
function mapBackendProduct(bp: any): Product {
  let mappedCategory: any = bp.category;
  if (bp.category === "custom-team-jersey" && bp.subCategory) {
    mappedCategory = bp.subCategory;
  }

  return {
    id: bp.id,
    code: bp.code || "JF-001",
    name: bp.name,
    category: mappedCategory,
    price: Number(bp.price) || 699,
    mrp: Number(bp.mrp) || 999,
    material: bp.material || "Dry-Fit Interlock Polyester",
    // description: bp.description || "High-performance sports jersey engineered for comfort and durability.",
    // images: Array.isArray(bp.images) && bp.images.length > 0 ? bp.images : [bp.image || "/assets/jersey-1.jpg"],
    // rating: Number(bp.rating) || 4.8,

    description: bp.description || "",
overview: bp.overview || bp.description || "",
washCare: bp.washCare || bp.wash_care || "",
designGuidelines: bp.designGuidelines || bp.design_guidelines || "",
images:
  Array.isArray(bp.images) && bp.images.length > 0
    ? bp.images.map((u: string) => resolveMediaUrl(u))
    : [resolveMediaUrl(bp.image) || "/assets/jersey-1.jpg"],
rating: Number(bp.rating) || 0,  // see Problem 2 as well
    tag: bp.tag || undefined,
       isExclusiveTopWear: Boolean(bp.isExclusiveTopWear),
    family: bp.family,
    dbCategory: bp.category,
    subCategory: bp.subCategory || undefined,
  };
}

let productsInflight: Promise<void> | null = null;

export function useLiveProducts(initialFallback = PRODUCTS) {
  const [products, setProducts] = useState<Product[]>(cachedProducts || []);

  useEffect(() => {
    const handler = (next: Product[]) => setProducts(next);
    listeners.add(handler);

        const cached = readTimedCache<Product[]>(PRODUCTS_CACHE_KEY);
    if (cached) {
      setProducts(
        cached.data.map((p) => ({
          ...p,
          images: Array.isArray(p.images) ? p.images.map((u) => resolveMediaUrl(u)) : [],
        })),
      );
      if (cached.fresh) {
        return () => {
          listeners.delete(handler);
        };
      }
    }

    if (!productsInflight) {
      productsInflight = callBackendApi("storefront.listProducts", { page: 1, pageSize: 200 })
        .then((res) => {
          if (res && Array.isArray(res.products)) {
            notify(res.products.map(mapBackendProduct));
          } else {
            notify([]);
          }
        })
        .catch((err) => {
          console.warn("Could not load products from backend API:", err?.message);
        })
        .finally(() => {
          productsInflight = null;
        });
    }

    return () => {
      listeners.delete(handler);
    };
  }, [initialFallback]);

  return products;
}
export async function fetchLiveProduct(id: string): Promise<Product | null> {
  try {
    const res = await callBackendApi("storefront.getProduct", { id });
    if (res) {
      return mapBackendProduct(res);
    }
  } catch (err) {
    // fallback
  }
  return null;
}

export interface CustomTshirtOption {
  type: any;
  price: number;
  mrp: number;
  text: string;
}

let cachedCustomDesignOptions: CustomTshirtOption[] | null =
  readTimedCache<CustomTshirtOption[]>(DESIGN_OPTS_CACHE_KEY)?.data ?? null;
const designOptionListeners = new Set<(opts: CustomTshirtOption[]) => void>();

export function useLiveCustomDesignOptions(initialFallback: CustomTshirtOption[]) {
  const [options, setOptions] = useState<CustomTshirtOption[]>(
    cachedCustomDesignOptions || initialFallback,
  );

  useEffect(() => {
    const handler = (next: CustomTshirtOption[]) => setOptions(next);
    designOptionListeners.add(handler);

    const cached = readTimedCache<CustomTshirtOption[]>(DESIGN_OPTS_CACHE_KEY);
    if (cached) {
      setOptions(cached.data);
      if (cached.fresh) {
        return () => {
          designOptionListeners.delete(handler);
        };
      }
    }

    callBackendApi("storefront.listCustomDesignOptions")
      .then((res) => {
        if (Array.isArray(res) && res.length > 0) {
          // Map DB records to storefront CUSTOM_TSHIRT_OPTIONS
          const mapped: CustomTshirtOption[] = res.map((item: any) => {
            let type: any = "Front Printed Jersey";
            if (item.id === "front-back-printed-jersey" || item.name?.includes("Front & Back")) {
              type = "Front & Back Printed Jersey";
            } else if (item.id === "all-over-print-jersey" || item.name?.includes("All Over")) {
              type = "All Over Print Jersey";
            }

            const fallback = initialFallback.find((f) => f.type === type);
            return {
              type,
              price: Number(item.price) || fallback?.price || 599,
              mrp: fallback?.mrp || Math.round((Number(item.price) || 599) * 1.5),
              text: item.description || fallback?.text || "",
            };
          });

          cachedCustomDesignOptions = mapped;
          writeTimedCache(DESIGN_OPTS_CACHE_KEY, mapped);
          designOptionListeners.forEach((fn) => fn(mapped));
        }
      })
      .catch((err) => {
        console.warn("Could not load custom design options from backend:", err?.message);
      });

    return () => {
      designOptionListeners.delete(handler);
    };
  }, [initialFallback]);

  return options;
}
