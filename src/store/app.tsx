import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { openRazorpay, type RazorpayCheckoutSession } from "@/lib/razorpay";
import {
  getStoredReferralToken,
  KEYS,
  read,
  setStoredReferralToken,
  uid,
  write,
} from "@/lib/storage";
import type { Product } from "@/types";
// import { SEED_REVIEWS, PRODUCTS } from "@/data/products";
import { callBackendApi, resolveMediaUrl } from "@/lib/api-client";
import type { Address, CartItem, Order, Review, User } from "@/types";
import fallbackImg from "@/assets/jersey-1.jpg";

export interface Coupon {
  code: string;
  label: string;
  flat: number;
  minSubtotal: number;
}

export const COUPONS: Coupon[] = [
  // { code: "JERSEY100", label: "Flat ₹100 off", flat: 100, minSubtotal: 0 },
  // { code: "FIT200", label: "Flat ₹200 off above ₹2,000", flat: 200, minSubtotal: 2000 },
  // { code: "SQUAD500", label: "Flat ₹500 off above ₹6,000", flat: 500, minSubtotal: 6000 },
];

export const GST_RATE = 0.05;

interface AppState {
  ready: boolean;
  user: User | null;
  signup: (d: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<string | null> | string | null;
  login: (email: string, password: string) => Promise<string | null> | string | null;
  loginWithGoogle: (credential: string) => Promise<string | null>;
  logout: () => void;
  authOpen: boolean;
  openAuth: (redirectTo?: string) => void;
  closeAuth: () => void;
  authRedirect: string | null;

  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  cartCount: number;

  coupon: Coupon | null;
  applyCoupon: (code: string) => Promise<boolean> | boolean;
  removeCoupon: () => void;
  totals: { subtotal: number; discount: number; gst: number; total: number };

  addresses: Address[];
  saveAddress: (a: Omit<Address, "id">, id?: string) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;

  orders: Order[];
  refreshOrders: () => Promise<void>;
  placeOrder: (address: Address, payment: string, payMode?: "full" | "advance") => Promise<Order>;
  payBalance: (id: string) => Promise<void>; // was void
  advanceOrder: (id: string) => void;

  reviews: Review[];
  addReview: (r: Omit<Review, "id" | "date">, orderId?: string) => Promise<void>;
  productReviews: (productId: string) => Review[];

  referralToken: string | null;
  agentPrices: Record<string, number>;
  getEffectivePrice: (product: Pick<Product, "id" | "price">) => number;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authRedirect, setAuthRedirect] = useState<string | null>(null);
    const [referralToken, setReferralToken] = useState<string | null>(null);
  const [agentPrices, setAgentPrices] = useState<Record<string, number>>({});
  const [serverTotals, setServerTotals] = useState<{
    subtotal: number;
    discount: number;
    gst: number;
    total: number;
  } | null>(null);

  const loadReviews = useCallback(async () => {
    try {
      const server = await callBackendApi("storefront.listProductReviews");
      if (Array.isArray(server)) {
        const mapped: Review[] = server.map((sr: any) => ({
          id: sr.id || uid("rev"),
          productId: sr.productId,
          user: sr.customerName || sr.user || "Customer",
          rating: Number(sr.rating) || 5,
          text: sr.reviewText || sr.comment || sr.text || "",
          date: sr.createdAt || sr.date || new Date().toISOString(),
        }));
        setReviews(mapped);
        write(KEYS.reviews, mapped);
      }
    } catch {
      /* keep cached reviews */
    }
  }, []);
  // Hydrate from localStorage first, then sync with backend
  useEffect(() => {
    const cachedUser = read<User | null>(KEYS.session, null);
    setUser(cachedUser);
    setCart(read<CartItem[]>(KEYS.cart, []));
    if (cachedUser?.email) {
      const emailKey = cachedUser.email.toLowerCase();
      setAddresses(read<Address[]>(`${KEYS.addresses}_${emailKey}`, []));
      setOrders(read<Order[]>(`${KEYS.orders}_${emailKey}`, []));
    } else {
      setAddresses([]);
      setOrders([]);
    }

    const stored = read<Review[]>(KEYS.reviews, []);
    setReviews(stored);
    setReady(true);

    const lastRevSync = read<number>("jf_reviews_sync_at", 0);
    if (Date.now() - lastRevSync > 5 * 60 * 1000) {
      callBackendApi("storefront.listProductReviews")
        .then((serverReviews) => {
          if (Array.isArray(serverReviews)) {
            const mapped: Review[] = serverReviews.map((sr: any) => ({
              id: sr.id || uid("rev"),
              productId: sr.productId,
              user: sr.customerName || sr.user || "Customer",
              rating: Number(sr.rating) || 5,
              text: sr.reviewText || sr.comment || sr.text || "",
              date: sr.createdAt || new Date().toISOString(),
            }));
            setReviews(mapped);
            write(KEYS.reviews, mapped);
            write("jf_reviews_sync_at", Date.now());
          }
        })
        .catch(() => {});
    }
  }, []);
    const locationSearch = useRouterState({ select: (s) => s.location.searchStr });

  // Capture ?ref=TOKEN from URL or restore tab-session referral token, then validate with backend
  useEffect(() => {
    if (typeof window === "undefined") return;
    const urlParams = new URLSearchParams(locationSearch || window.location.search);
    const refParam = urlParams.get("ref")?.trim();

    if (refParam === "none" || refParam === "clear") {
      setStoredReferralToken(null);
      setReferralToken(null);
      setAgentPrices({});
      return;
    }

    const candidate = refParam || getStoredReferralToken();
    if (!candidate) {
      setReferralToken(null);
      setAgentPrices({});
      return;
    }

    let cancelled = false;
    callBackendApi<{
      valid: boolean;
      agent: { id: string; agentCode: string; fullName: string; referralToken: string } | null;
      prices: Record<string, number>;
    }>("storefront.resolveReferral", { token: candidate })
      .then((res) => {
        if (cancelled) return;
        if (res?.valid && res.agent?.referralToken) {
          setStoredReferralToken(res.agent.referralToken);
          setReferralToken(res.agent.referralToken);
          setAgentPrices(res.prices || {});
        } else {
          setStoredReferralToken(null);
          setReferralToken(null);
          setAgentPrices({});
        }
      })
      .catch(() => {
        // Keep existing session token on transient network error
      });

    return () => {
      cancelled = true;
    };
  }, [locationSearch]);

  const getEffectivePrice = useCallback(
    (product: Pick<Product, "id" | "price">) => {
      const custom = agentPrices[product.id];
      return typeof custom === "number" && custom >= product.price ? custom : product.price;
    },
    [agentPrices],
  );
  const refreshOrders = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!user?.email) return;
      const emailKey = user.email.toLowerCase();
      const dataKey = `${KEYS.orders}_${emailKey}`;
      const metaKey = `jf_orders_meta_${emailKey}`;

      // Show cache immediately (hydrate already set state; this is for revalidate)
      if (!opts?.force) {
        try {
          const serverMeta = await callBackendApi<{
            count: number;
            maxUpdatedAt: string | null;
          }>("storefront.getCustomerOrdersMeta", {
            email: user.email,
            userId: user.id,
          });
          const cachedMeta = read<{ count?: number; maxUpdatedAt?: string | null }>(metaKey, {});
          const cached = read<Order[]>(dataKey, []);
          if (
            cached.length > 0 &&
            cachedMeta.count === serverMeta.count &&
            cachedMeta.maxUpdatedAt === serverMeta.maxUpdatedAt
          ) {
            setOrders(cached);
            return; // ← no full DB list fetch
          }
        } catch {
          // continue to full fetch
        }
      }

      try {
        const serverOrders = await callBackendApi("storefront.getCustomerOrders", {
          email: user.email,
          userId: user.id,
        });
        if (Array.isArray(serverOrders)) {
          setOrders((localOrders) => {
            const mappedServer: Order[] = serverOrders.map((so: any) => {
              const matchedLocal = localOrders.find((lo) => lo.id === so.id);

              const rawItems = so.items || [];
              const items: CartItem[] = rawItems.map((si: any) => {
                const li = matchedLocal?.items.find((x) => x.productId === si.productId);
                const qty = Number(si.quantity) || 0;
                const unit = Number(si.unitPrice) || 0; // server unitPrice = product price only
                const pct = Number(si.discountPct) || 0;

                const productSubtotal = li?.productSubtotal ?? unit * qty;
                const discountAmount =
                  li?.discountAmount ?? Math.round((productSubtotal * pct) / 100);
                // print charge isn't stored per item on the server, but for a single-item order
                // it equals order.subtotal − product subtotal
                const printTotal =
                  li?.printTotal ??
                  (rawItems.length === 1 ? Math.max(0, Number(so.subtotal) - productSubtotal) : 0);
                const lineTotal = li?.lineTotal ?? productSubtotal - discountAmount + printTotal;

                return {
                  id: si.id,
                  productId: si.productId,
                  name: si.productName,
                  code: li?.code || "JF",
                  image: resolveMediaUrl(si.image || li?.image) || fallbackImg,
                  unitPrice: unit,
                  printType: si.printType || "Sublimation Print",
                  printCategories: si.addOns || [],
                  sizes: [{ size: si.size, qty }],
                  rows: (si.names || []).map((name: string, idx: number) => ({
                    key: `r-${idx}`,
                    size: si.size,
                    name,
                    number: si.numbers?.[idx] || "",
                  })),
                  note: si.note || "",
                  totalQty: qty,
                  lineTotal,
                  discountPct: pct,
                  productSubtotal,
                  discountAmount,
                  printTotal,
                  perPiece: qty ? Math.round(lineTotal / qty) : 0,
                };
              });

              return {
                id: so.id,
                date: so.createdAt || new Date().toISOString(),
                items: items.length > 0 ? items : matchedLocal?.items || [],
                address: {
                  id: matchedLocal?.address.id ?? "adr",
                  name: so.customerName,
                  phone: so.customerPhone,
                  house: so.address?.line ?? "",
                  city: so.address?.city ?? "",
                  state: so.address?.state ?? "India",
                  pincode: so.address?.pincode ?? "",
                  isDefault: true,
                  ...(so.address?.company ? { company: so.address.company } : {}),
                  ...(so.address?.gstin ? { gstin: so.address.gstin } : {}),
                },
                payment: so.paymentMethod,
                payMode: so.payMode,
                amountPaid: so.amountPaid,
                balancePaid: so.balancePaid === 0,
                subtotal: so.subtotal,
                discount: so.discount,
                coupon: so.coupon || undefined,
                gst: so.gst,
                total: so.total,
                statusIndex: so.statusIndex ?? 0,
                reviewedProducts: matchedLocal?.reviewedProducts || [],
              };
            });

            // Store isolated per user email
            write(`${KEYS.orders}_${user.email.toLowerCase()}`, mappedServer);
            write(dataKey, mappedServer);

            // NEW: store meta for next visit
            const maxUpdatedAt = serverOrders.reduce(
              (max: string | null, so: any) => {
                const t = so.updatedAt || so.createdAt || null;
                if (!t) return max;
                if (!max || new Date(t) > new Date(max)) return t;
                return max;
              },
              null as string | null,
            );
            write(metaKey, {
              count: mappedServer.length,
              maxUpdatedAt,
              fetchedAt: Date.now(),
            });

            return mappedServer;
          });
        }
      } catch (err) {
        console.warn("Could not sync customer orders from backend:", err);
      }
    },
    [user?.email, user?.id],
  );

  // Orders are fetched only when opening /profile/orders (no global 5s polling).

  /* ---------------- auth ---------------- */
  const signup: AppState["signup"] = async (d) => {
    try {
      const serverUser = await callBackendApi("storefront.signup", {
        name: d.name,
        email: d.email,
        phone: d.phone,
        password: d.password,
      });

      if (serverUser && serverUser.id) {
        const u: User = {
          id: serverUser.id,
          name: serverUser.name,
          email: serverUser.email,
          phone: serverUser.phone,
          provider: "email",
        };
        write(KEYS.session, u);
        setUser(u);
        const emailKey = u.email.toLowerCase();
        setAddresses(read<Address[]>(`${KEYS.addresses}_${emailKey}`, []));
        setOrders(read<Order[]>(`${KEYS.orders}_${emailKey}`, []));
        toast.success(`Welcome to Jersifit, ${u.name.split(" ")[0]}!`);
        return null;
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes("failed with status")) {
        return err.message;
      }
    }

    // Local fallback if offline
    const users = read<User[]>(KEYS.users, []);
    if (users.some((u) => u.email.toLowerCase() === d.email.toLowerCase()))
      return "An account with this email already exists.";
    const u: User = { id: uid("usr"), ...d, provider: "email" };
    write(KEYS.users, [...users, u]);
    write(KEYS.session, u);
    setUser(u);
    const emailKey = u.email.toLowerCase();
    setAddresses(read<Address[]>(`${KEYS.addresses}_${emailKey}`, []));
    setOrders(read<Order[]>(`${KEYS.orders}_${emailKey}`, []));
    toast.success(`Welcome to Jersifit, ${u.name.split(" ")[0]}!`);
    return null;
  };

  const login: AppState["login"] = async (email, password) => {
    try {
      const serverUser = await callBackendApi("storefront.login", {
        email,
        password,
      });

      if (serverUser && serverUser.id) {
        const u: User = {
          id: serverUser.id,
          name: serverUser.name,
          email: serverUser.email,
          phone: serverUser.phone,
          provider: "email",
        };
        write(KEYS.session, u);
        setUser(u);
        const emailKey = u.email.toLowerCase();
        setAddresses(read<Address[]>(`${KEYS.addresses}_${emailKey}`, []));
        setOrders(read<Order[]>(`${KEYS.orders}_${emailKey}`, []));
        toast.success(`Welcome back, ${u.name.split(" ")[0]}!`);
        return null;
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes("failed with status")) {
        return err.message;
      }
    }

    // Local fallback if offline
    const users = read<User[]>(KEYS.users, []);
    const u = users.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!u) return "No account found with this email.";
    if (u.password !== password) return "Incorrect password.";
    write(KEYS.session, u);
    setUser(u);
    const emailKey = u.email.toLowerCase();
    setAddresses(read<Address[]>(`${KEYS.addresses}_${emailKey}`, []));
    setOrders(read<Order[]>(`${KEYS.orders}_${emailKey}`, []));
    toast.success(`Welcome back, ${u.name.split(" ")[0]}!`);
    return null;
  };

  // const loginWithGoogle = () => {
  //   const users = read<User[]>(KEYS.users, []);
  //   const email = "demo.player@gmail.com";
  //   let u = users.find((x) => x.email === email);
  //   if (!u) {
  //     u = { id: uid("usr"), name: "Demo Player", email, phone: "9876543210", provider: "google" };
  //     write(KEYS.users, [...users, u]);
  //   }
  //   write(KEYS.session, u);
  //   setUser(u);
  //   toast.success("Signed in with Google");
  // };

  const loginWithGoogle: AppState["loginWithGoogle"] = async (credential) => {
    try {
      const serverUser = await callBackendApi("storefront.googleLogin", { credential });
      const u: User = {
        id: serverUser.id,
        name: serverUser.name,
        email: serverUser.email,
        phone: serverUser.phone ?? "",
        provider: "google",
      };
      write(KEYS.session, u);
      setUser(u);
      const emailKey = u.email.toLowerCase();
      setAddresses(read<Address[]>(`${KEYS.addresses}_${emailKey}`, []));
      setOrders(read<Order[]>(`${KEYS.orders}_${emailKey}`, []));
      toast.success(`Welcome, ${u.name.split(" ")[0]}!`);
      return null;
    } catch (err: any) {
      return err?.message || "Google sign-in failed. Please try again.";
    }
  };

  const logout = () => {
    write(KEYS.session, null);
    setUser(null);
    setOrders([]);
    setAddresses([]);
    toast("Logged out");
  };

  const openAuth = (redirectTo?: string) => {
    setAuthRedirect(redirectTo ?? null);
    setAuthOpen(true);
  };
  const closeAuth = () => setAuthOpen(false);

  /* ---------------- cart ---------------- */
  const mapCartToRpc = useCallback(
    (items: CartItem[]) =>
      items.map((i) => {
        const sizeBreakdown = (i.sizes || []).map(({ size, qty }) => {
          const sizeRows = (i.rows || []).filter((r) => r.size === size);
          return {
            size,
            qty,
            names: sizeRows.filter((r) => r.name).map((r) => r.name),
            numbers: sizeRows.filter((r) => r.number).map((r) => r.number),
          };
        });

        return {
          productId: i.productId,
          quantity: i.totalQty,
          size:
            sizeBreakdown.length > 1
              ? "Mixed"
              : (sizeBreakdown[0]?.size ?? i.sizes?.[0]?.size ?? "M"),
          printType: i.printType,
          addOns: i.printCategories || [],
          names: i.rows?.filter((r) => r.name).map((r) => r.name) || [],
          numbers: i.rows?.filter((r) => r.number).map((r) => r.number) || [],
          note: i.note || "",
          logoFileUrl: i.logo || undefined,
          rosterFileUrl: i.rosterFile?.dataUrl || undefined,
          rosterFileName: i.rosterName || undefined,
          sizeBreakdown,
        };
      }),
    [],
  );

  useEffect(() => {
    if (!ready) return;
    write(KEYS.cart, cart);
  }, [ready, cart]);

  useEffect(() => {
    if (!ready || cart.length === 0) {
      setServerTotals(null);
      return;
    }
    let cancelled = false;
    callBackendApi<any>("storefront.priceCart", {
      cart: mapCartToRpc(cart),
      couponCode: coupon?.code || undefined,
      referralToken: referralToken || undefined,
    })
      .then((res) => {
        if (cancelled || !res) return;
        setServerTotals({
          subtotal: Number(res.subtotal) || 0,
          discount: (Number(res.totalTierDiscount) || 0) + (Number(res.couponDiscount) || 0),
          gst: Number(res.gst) || 0,
          total: Number(res.total) || 0,
        });
        if (Array.isArray(res.items)) {
          setCart((prev) => {
            let changed = false;
            const next = prev.map((ci, idx) => {
              const srv = res.items[idx];
              if (!srv || srv.productId !== ci.productId) return ci;
              const nextUnit = Number(srv.unitPrice) + Number(srv.printChargePerItem || 0);
              const nextLine = Number(srv.itemTotal);
              const nextSub = Number(srv.baseTotal);
              const nextDiscAmt = Number(srv.discountAmount);
              const nextDiscPct = Number(srv.discountPct);
              const nextPrint = Number(srv.totalPrintCharge);
              const nextPerPc = ci.totalQty ? Math.round(nextLine / ci.totalQty) : 0;
              if (
                ci.unitPrice === nextUnit &&
                ci.lineTotal === nextLine &&
                ci.productSubtotal === nextSub
              ) {
                return ci;
              }
              changed = true;
              return {
                ...ci,
                unitPrice: nextUnit,
                lineTotal: nextLine,
                productSubtotal: nextSub,
                discountAmount: nextDiscAmt,
                discountPct: nextDiscPct,
                printTotal: nextPrint,
                perPiece: nextPerPc,
              };
            });
            return changed ? next : prev;
          });
        }
      })
      .catch(() => {
        /* keep local estimate if offline */
      });
    return () => {
      cancelled = true;
    };
  }, [ready, cart.length, coupon?.code, referralToken, JSON.stringify(cart.map((c) => `${c.id}:${c.totalQty}:${c.printType}`)), mapCartToRpc]);

  const addToCart = (item: CartItem) => {
    setCart((c) => [...c, item]);
    toast.success("Added to cart", { description: `${item.name} · ${item.totalQty} pcs` });
  };
  const removeFromCart = (id: string) => {
    setCart((c) => c.filter((i) => i.id !== id));
    toast("Item removed from cart");
  };
  const clearCart = () => setCart([]);

  const subtotal = cart.reduce((s, i) => s + i.lineTotal, 0);
  const discount = coupon && subtotal >= coupon.minSubtotal ? Math.min(coupon.flat, subtotal) : 0;
  const gst = Math.round((subtotal - discount) * GST_RATE);
  const totals = serverTotals
    ? {
        subtotal: serverTotals.subtotal,
        discount: serverTotals.discount,
        gst: serverTotals.gst,
        total: serverTotals.total,
      }
    : {
        subtotal,
        discount,
        gst,
        total: subtotal - discount + gst,
      };

  const applyCoupon = async (code: string) => {
    const cleanCode = code.trim().toUpperCase();

    // First validate with backend admin API
    try {
      const serverRes = await callBackendApi("storefront.validateCoupon", {
        code: cleanCode,
        subtotal,
      });

      if (serverRes && serverRes.valid) {
        const c: Coupon = {
          code: serverRes.coupon?.code || cleanCode,
          label: serverRes.coupon?.name || `Flat ₹${serverRes.discount} off`,
          flat: Number(serverRes.discount) || 0,
          minSubtotal: Number(serverRes.coupon?.minSubtotal) || 0,
        };
        setCoupon(c);
        toast.success(`${c.code} applied — ${c.label}`);
        return true;
      }
    } catch {
      // Fallback to local coupons
    }

    const c = COUPONS.find((x) => x.code === cleanCode);
    if (!c) {
      toast.error("Invalid coupon code");
      return false;
    }
    if (subtotal < c.minSubtotal) {
      toast.error(`Add ₹${c.minSubtotal - subtotal} more to use ${c.code}`);
      return false;
    }
    setCoupon(c);
    toast.success(`${c.code} applied — ${c.label}`);
    return true;
  };

  const removeCoupon = () => {
    setCoupon(null);
    toast("Coupon removed");
  };

  /* ---------------- addresses ---------------- */
  const saveAddress: AppState["saveAddress"] = (a, id) => {
    setAddresses((list) => {
      let next = id
        ? list.map((x) => (x.id === id ? { ...a, id } : x))
        : [...list, { ...a, id: uid("adr") }];
      const targetId = id ?? next[next.length - 1]?.id;
      if (a.isDefault) next = next.map((x) => ({ ...x, isDefault: x.id === targetId }));
      if (!next.some((x) => x.isDefault) && next[0]) next[0] = { ...next[0], isDefault: true };

      if (user?.email) {
        write(`${KEYS.addresses}_${user.email.toLowerCase()}`, next);
      }
      return next;
    });
    toast.success(id ? "Address updated" : "Address added");
  };
  const deleteAddress = (id: string) => {
    setAddresses((l) => {
      const next = l.filter((x) => x.id !== id);
      if (user?.email) {
        write(`${KEYS.addresses}_${user.email.toLowerCase()}`, next);
      }
      return next;
    });
    toast("Address deleted");
  };
  const setDefaultAddress = (id: string) => {
    setAddresses((l) => {
      const next = l.map((x) => ({ ...x, isDefault: x.id === id }));
      if (user?.email) {
        write(`${KEYS.addresses}_${user.email.toLowerCase()}`, next);
      }
      return next;
    });
    toast.success("Default address updated");
  };

  /* ---------------- orders ---------------- */
  const placeOrder: AppState["placeOrder"] = async (address, payment, payMode = "full") => {
    const advance = payMode === "advance";
    let orderId = `JF${Date.now().toString().slice(-8)}`;

    // Map cart items to backend RPC format (keep totalQty for MOQ/discounts;
    // send sizeBreakdown so admin sees size × qty × name)
    const backendCartItems = cart.map((i) => {
      const sizeBreakdown = (i.sizes || []).map(({ size, qty }) => {
        const sizeRows = (i.rows || []).filter((r) => r.size === size);
        return {
          size,
          qty,
          names: sizeRows.filter((r) => r.name).map((r) => r.name),
          numbers: sizeRows.filter((r) => r.number).map((r) => r.number),
        };
      });

      return {
        productId: i.productId,
        quantity: i.totalQty,
        size:
          sizeBreakdown.length > 1
            ? "Mixed"
            : (sizeBreakdown[0]?.size ?? i.sizes?.[0]?.size ?? "M"),
        printType: i.printType,
        addOns: i.printCategories || [],
        names: i.rows?.filter((r) => r.name).map((r) => r.name) || [],
        numbers: i.rows?.filter((r) => r.number).map((r) => r.number) || [],
        note: i.note || "",
        logoFileUrl: i.logo || undefined,
        rosterFileUrl: i.rosterFile?.dataUrl || undefined,
        rosterFileName: i.rosterName || undefined,
        sizeBreakdown,
      };
    });

    // Online payment via Razorpay. The backend prices the cart, opens a Razorpay order,
    // and creates the shop order ONLY after it has verified the payment.
    let paidWith = payment;
    try {
      const session = await callBackendApi<RazorpayCheckoutSession>(
        "storefront.payments.createCheckout",
        {
          cart: backendCartItems,
          customer: {
            id: user?.id,
            name: user?.name || "Customer", // account name only
            email: user?.email || "customer@example.com",
            phone: user?.phone || address.phone || "", // prefer account phone
            city: address.city || "Odisha",
          },
          address: {
            line: address.house || "Address Line",
            city: address.city,
            state: address.state || "India",
            pincode: address.pincode,
            company: address.company || undefined,
            gstin: address.gstin || undefined,
          },
                  payMode,
          couponCode: coupon?.code || undefined,
          referralToken: referralToken || undefined,
        },
      );

      const paid = await openRazorpay(session, advance ? "50% advance payment" : "Order payment");

      const serverResult = await callBackendApi("storefront.payments.verify", paid);
      if (serverResult?.pending) {
        toast.success("Payment received. Your order will appear in My Orders shortly.");
      }
      const createdId = serverResult?.order?.id;
      if (createdId) orderId = createdId;
      if (serverResult?.order?.paymentMethod) paidWith = serverResult.order.paymentMethod;
    } catch (err: any) {
      toast.error(err?.message || "Could not place your order. Please try again.");
      throw err;
    }

    const order: Order = {
      id: orderId,
      date: new Date().toISOString(),
      items: cart,
      address,
      payment: paidWith,
      payMode,
      amountPaid: advance ? Math.round(totals.total / 2) : totals.total,
      balancePaid: !advance,
      subtotal: totals.subtotal,
      discount: totals.discount,
      coupon: coupon?.code,
      gst: totals.gst,
      total: totals.total,
      statusIndex: 0,
      reviewedProducts: [],
    };

    setOrders((o) => [order, ...o]);
    setCart([]);
    setCoupon(null);
    return order;
  };

    const payBalance = async (id: string) => {
    try {
      // Remaining 50% is paid online via Razorpay; the backend reads the amount from the order.
      const session = await callBackendApi<RazorpayCheckoutSession>(
        "storefront.payments.createBalanceCheckout",
        { orderId: id, email: user?.email },
      );
      const paid = await openRazorpay(session, `Remaining 50% for ${id}`);
      await callBackendApi("storefront.payments.verify", paid);

      setOrders((list) =>
        list.map((o) => (o.id === id ? { ...o, balancePaid: true, amountPaid: o.total } : o)),
      );
      toast.success("Remaining 50% paid — your order is fully settled.");

      // Keep local cache + admin in sync
      if (user?.email) {
  write(`jf_orders_meta_${user.email.toLowerCase()}`, {});
}
void refreshOrders({ force: true });
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Could not complete remaining payment. Please try again.");
      throw err;
    }
  };

  const advanceOrder = (id: string) => {
    setOrders((list) =>
      list.map((o) => (o.id === id ? { ...o, statusIndex: Math.min(4, o.statusIndex + 1) } : o)),
    );
  };

  /* ---------------- reviews ---------------- */
  const addReview: AppState["addReview"] = async (r, orderId) => {
    const newRev: Review = { ...r, id: uid("rev"), date: new Date().toISOString() };
    setReviews((l) => [newRev, ...l]);

    if (orderId) {
      setOrders((list) =>
        list.map((o) =>
          o.id === orderId ? { ...o, reviewedProducts: [...o.reviewedProducts, r.productId] } : o,
        ),
      );
    }

    // Sync review to Admin Studio
    try {
      await callBackendApi("storefront.createReview", {
        productId: r.productId,
        customerName: r.user,
        rating: r.rating,
        reviewText: r.text,
      });
    } catch {
      // Local copy is already retained
    }

    toast.success("Thanks for your review!");
  };

  const productReviews = useCallback(
    (productId: string) => reviews.filter((r) => r.productId === productId),
    [reviews],
  );

  const value = useMemo<AppState>(
    () => ({
      ready,
      user,
      signup,
      login,
      loginWithGoogle,
      logout,
      authOpen,
      openAuth,
      closeAuth,
      authRedirect,
      cart,
      addToCart,
      removeFromCart,
      clearCart,
      cartCount: cart.reduce((s, i) => s + i.totalQty, 0),
      coupon,
      applyCoupon,
      removeCoupon,
      totals,
      addresses,
      saveAddress,
      deleteAddress,
      setDefaultAddress,
      orders,
      refreshOrders,
      placeOrder,
      payBalance,
      advanceOrder,
      reviews,
      addReview,
      productReviews,
            referralToken,
      agentPrices,
      getEffectivePrice,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
       [ready, user, authOpen, authRedirect, cart, coupon, addresses, orders, reviews, refreshOrders, referralToken, agentPrices, getEffectivePrice, serverTotals],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
