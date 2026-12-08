import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, Quote } from "lucide-react";
import { SectionTitle } from "@/components/ui/kit";
import hero from "@/assets/hero-1.jpg";
import j1 from "@/assets/jersey-1.jpg";
import j2 from "@/assets/jersey-2.jpg";
import j3 from "@/assets/jersey-3.jpg";
import { useEffect, useState } from "react";
import { callBackendApi, resolveMediaUrl } from "@/lib/api-client";
export const Route = createFileRoute("/customers")({
  head: () => ({
    meta: [
      { title: "Our Customers — Teams Wearing Jersey Fit" },
      {
        name: "description",
        content:
          "Meet the clubs, academies, runners and community groups wearing custom Jersey Fit kits.",
      },
      { property: "og:title", content: "Our Customers — Jersey Fit" },
      {
        property: "og:description",
        content: "A gallery of teams and communities wearing Jersey Fit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CustomersPage,
});

const STATIC_CUSTOMERS = [
 
];
interface ShowcaseItem {
  id: string;
  name: string;
  city: string;
  type: string;
  image: string;
  productId?: string | undefined;
  quote: string;
}
function CustomersPage() {
const [live, setLive] = useState<ShowcaseItem[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  let mounted = true;
  const CACHE_KEY = "jf_showcase_cache_v1";
  const TTL_MS = 5 * 60 * 1000;

  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { at: number; data: ShowcaseItem[] };
      setLive(parsed.data);
      setLoading(false);
      if (Date.now() - parsed.at < TTL_MS) {
        return () => {
          mounted = false;
        };
      }
    } else {
      setLoading(true);
    }
  } catch {
    setLoading(true);
  }

  callBackendApi<any[]>("storefront.listShowcase")
    .then((rows) => {
      if (!mounted) return;

      const mapped: ShowcaseItem[] = rows.map((r) => ({
        id: r.id,
        name: r.name,
        city: r.location,
        type: r.subCategory || r.category || "Team",
        image: resolveMediaUrl(r.image),
        productId: r.productId || undefined,
        quote: r.description,
      }));

      setLive(mapped);
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: mapped }));
      } catch {
        /* ignore quota */
      }
    })
    .catch(() => {
      if (!mounted) return;
      setLive((prev) => (prev.length ? prev : []));
    })
    .finally(() => {
      if (mounted) {
        setLoading(false);
      }
    });

  return () => {
    mounted = false;
  };
}, []);

  const list = live;

  return (
    <div>
      <section className="relative min-h-[360px] overflow-hidden border-b border-border">
        <img
          src={j2}
          alt="Custom Jersey Fit teamwear"
          width={1600}
          height={900}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-background/70" />
        <div className="shell relative flex min-h-[360px] items-end py-14">
          <div className="max-w-3xl">
            <span className="text-xs font-extrabold uppercase tracking-[0.25em] text-lime">
              Our Customers
            </span>
            <h1 className="mt-3 text-4xl sm:text-7xl">
              Every jersey tells a <span className="text-gradient">team story</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm text-foreground/80 sm:text-lg">
              Clubs, academies and community squads that turned their identity into a kit.
            </p>
          </div>
        </div>
      </section>
      <section className="shell py-20">
        <SectionTitle
          kicker="Team Gallery"
          title="Worn with pride"
          sub="Teams, clubs and communities wearing Jersey Fit."
        />
        <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((customer, index) => (
            <article
              key={customer.id}
              className={`panel group flex flex-col overflow-hidden p-0 ${index === 0 || index === 5 ? "lg:col-span-2" : ""}`}
            >
              {customer.productId ? (
                <Link
                  to="/product/$productId"
                  params={{ productId: customer.productId }}
                  className="relative block aspect-4/3 overflow-hidden"
                  aria-label={`View ${customer.name} jersey details`}
                >
                  <img
                    src={customer.image}
                    alt={`${customer.name} jersey`}
                    loading="lazy"
                    width={1024}
                    height={768}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 rounded-full bg-lime px-3 py-1 text-[10px] font-black uppercase tracking-wider text-lime-foreground">
                    {customer.type}
                  </span>
                </Link>
              ) : (
                <div className="relative block aspect-4/3 overflow-hidden">
                  <img
                    src={customer.image}
                    alt={`${customer.name} jersey`}
                    loading="lazy"
                    width={1024}
                    height={768}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 rounded-full bg-lime px-3 py-1 text-[10px] font-black uppercase tracking-wider text-lime-foreground">
                    {customer.type}
                  </span>
                </div>
              )}
              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-xl">{customer.name}</h2>
                <p className="mt-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-accent" />
                  {customer.city}
                </p>
                <blockquote className="mt-4 flex gap-3 text-sm text-muted-foreground">
                  <Quote className="h-5 w-5 shrink-0 text-lime" />“{customer.quote}”
                </blockquote>
                {customer.productId ? (
                  <Link
                    to="/product/$productId"
                    params={{ productId: customer.productId }}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-heat px-5 py-3.5 text-xs font-black uppercase tracking-wider text-primary-foreground transition hover:glow sm:w-auto sm:py-3"
                    aria-label={`View ${customer.name} jersey details`}
                  >
                    View Jersey Details <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
