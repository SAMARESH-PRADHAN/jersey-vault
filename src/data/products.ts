import type { CategorySlug, Product, TopWearSubCategory, WinterSubCategory, PrintType } from "@/types";
import j1 from "@/assets/jersey-1.jpg";
import j2 from "@/assets/jersey-2.jpg";
import j3 from "@/assets/jersey-3.jpg";
import hero from "@/assets/hero-1.jpg";

export const CATEGORIES: { slug: CategorySlug; label: string; image: string; description: string }[] = [
  { slug: "all-over-print", label: "All Over Print Jersey", image: j1, description: "Edge-to-edge sublimation with unlimited colours." },
  { slug: "front-print", label: "Front Print Jersey", image: j2, description: "Crisp crests, sponsors and statement graphics." },
  { slug: "back-print", label: "Back Print Jersey", image: j3, description: "Player names and numbers made match-ready." },
  { slug: "cricket", label: "Cricket Jersey", image: hero, description: "Breathable match kits built for long innings." },
  { slug: "football", label: "Football Jersey", image: j2, description: "Fast-dry club kits for ninety-minute intensity." },
  { slug: "volleyball", label: "Volleyball Jersey", image: j1, description: "Flexible teamwear designed for every jump." },
  { slug: "basketball", label: "Basketball Jersey", image: j3, description: "Court-ready silhouettes with bold identity." },
  { slug: "kabaddi", label: "Kabaddi Jersey", image: hero, description: "Reinforced stretch kits for contact and movement." },
  { slug: "ganesh-puja", label: "Ganesh Puja Jersey", image: j1, description: "Coordinated community jerseys for your celebration." },
  { slug: "morning-walk", label: "Morning Walk Group", image: j2, description: "Comfortable group tees for every daily mile." },
  { slug: "marathon", label: "Marathon", image: j3, description: "Feather-light race jerseys that stay dry." },
];

export const TOP_WEAR_CATEGORY = {
  slug: "top-wear" as const,
  label: "Jersey Fit Top Wear",
  image: hero,
  description: "Exclusive ready-to-wear drops. No customisation, maximum three pieces per order.",
};

export const CUSTOM_PREMIUM_CATEGORY = {
  slug: "custom-premium" as const,
  label: "Custom Premium Collection",
  image: hero,
  description: "Premium fabrics with full customisation — sublimation, DTF, names, numbers and your logo.",
};

export const SHOP_CATEGORIES = [...CATEGORIES, TOP_WEAR_CATEGORY, CUSTOM_PREMIUM_CATEGORY];

/** Categories offered inside the Custom Team Jersey filter — Top Wear sells on its own page. */
export const SHOP_FILTER_CATEGORIES = SHOP_CATEGORIES.filter((category) => category.slug !== "top-wear");

export const TOP_WEAR_SUBCATEGORIES: { slug: TopWearSubCategory; label: string }[] = [
  { slug: "all", label: "All Top Wear" },
  { slug: "round-neck", label: "Round Neck T-Shirts" },
  { slug: "polo-neck", label: "Polo Neck T-Shirts" },
];

export const WINTER_TOP_WEAR_CATEGORY = {
  slug: "winter-top-wear" as const,
  label: "Winter Top Wear",
  image: hero,
  description: "Heavyweight hoodies, sweatshirts and oversized tees for cold mornings and winter training.",
};

export const WINTER_SUBCATEGORIES: { slug: WinterSubCategory; label: string }[] = [
  { slug: "all", label: "All Winter Top Wear" },
  { slug: "hoodie", label: "Premium Hoodies" },
  { slug: "sweatshirt", label: "Sweatshirts" },
  { slug: "oversized-tshirt", label: "Oversized T-Shirts" },
];

export const getCategory = (slug: CategorySlug | "all") =>
  slug === "all" ? undefined : SHOP_CATEGORIES.find((category) => category.slug === slug);

export const PRINT_CHARGES = { Logo: 40, Name: 30, Number: 30 } as const;

const gallery = (a: string) => [a, j2, j3, hero].filter((x, i, arr) => arr.indexOf(x) === i);

/** DEMO DATA — replace with GET /api/products later. */
export const PRODUCTS: Product[] = [];
/** CUSTOM T-SHIRT DESIGN page — edit prices / MOQ here. */
export const CUSTOM_TSHIRT_MOQ = 5;

export const CUSTOM_TSHIRT_OPTIONS: { type: PrintType; price: number; mrp: number; text: string }[] = [
  { type: "Front Printed Jersey", price: 599, mrp: 899, text: "Your design printed on the front only." },
  { type: "Front & Back Printed Jersey", price: 749, mrp: 1099, text: "Your design on the front, plus the back print." },
  { type: "All Over Print Jersey", price: 899, mrp: 1299, text: "Edge-to-edge sublimation of your full design." },
];

/** Standalone product (not in PRODUCTS, so it never appears in /shop). */
export const CUSTOM_TSHIRT_PRODUCT: Product = {
  id: "ct1",
  code: "JF-CT-1501",
  name: "Custom T-Shirt Design",
  category: "custom-tshirt",
  price: 599,
  mrp: 899,
  material: "180 GSM Premium Dry-Fit Polyester",
  description: "Upload your own design and we print it on a premium dry-fit jersey. Choose front, front & back, or all over print.",
  images: gallery(j1),
  rating: 4.8,
  tag: "Your Design",
};

// REPLACE the old getProduct line with this:
export const getProduct = (id: string) =>
  PRODUCTS.find((p) => p.id === id) ?? (id === CUSTOM_TSHIRT_PRODUCT.id ? CUSTOM_TSHIRT_PRODUCT : undefined);

/** Materials available across the custom range (Top Wear & Winter Top Wear excluded). */
export const SHOP_MATERIALS = Array.from(
  new Set(PRODUCTS.filter((p) => p.category !== "winter-top-wear" && p.category !== "top-wear").map((p) => p.material)),
).sort();

export const WINTER_PRODUCTS = PRODUCTS.filter((p) => p.category === "winter-top-wear");

export const SEED_REVIEWS = [
  // { user: "Rohit Sharma", rating: 5, text: "Ordered 22 jerseys for our club — print quality is unreal and delivery was 4 days early." },
  // { user: "Ananya Iyer", rating: 5, text: "Fabric is light but not see-through. Names and numbers look factory perfect." },
  // { user: "Karan Mehta", rating: 4, text: "Great value for bulk. Sizing runs true, 2XL fit our keeper well." },
  // { user: "Sneha Rao", rating: 5, text: "The all-over print colours are still vivid after 15 washes. Highly recommend." },
  // { user: "Vikram Nair", rating: 5, text: "Uploaded our logo and got a proof the same day. Super smooth process." },
  // { user: "Priya Das", rating: 4, text: "Neon green looks even better in person. Will reorder for the next season." },
  // { user: "Aditya Kulkarni", rating: 5, text: "Sublimation finish feels premium — teammates thought it was a big brand kit." },
];

/** Bulk discount on PRODUCT price only (never on print charges). */
export const QTY_DISCOUNT_TIERS = [
  { min: 10, max: 22, pct: 10, label: "10 – 22 pcs" },
  { min: 23, max: 40, pct: 20, label: "23 – 40 pcs" },
  { min: 41, max: 70, pct: 30, label: "41 – 70 pcs" },
  { min: 71, max: null, pct: 40, label: "71+ pcs" },
] as const;

export const getQtyDiscountPct = (qty: number): number =>
  QTY_DISCOUNT_TIERS.find((t) => qty >= t.min && (t.max === null || qty <= t.max))?.pct ?? 0;