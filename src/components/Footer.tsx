import { Link } from "@tanstack/react-router";
import { Facebook, Instagram, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { CATEGORIES, TOP_WEAR_CATEGORY } from "@/data/products";


const PARENT = {
  name: "Arrheniux Enterprises",
  website: "https://www.arrheniux.com", // ← put the real website link here
  logo: "/arrhenius-logo.png",
};
export function Footer() {
  return (
    <footer className="mt-24 border-t border-border bg-surface/40">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
                    <img src="/Logo.svg" alt="Jersey Fit" className="h-60 w-auto object-contain" />
          <p className="mt-3 text-sm text-muted-foreground">
            Custom sports jerseys printed in-house. Squad kits, club kits and one-off pieces — made in India, shipped everywhere.
          </p>
          <div className="mt-5 flex gap-2">
            {[Instagram, Facebook, Youtube].map((Icon, i) => (
              <a key={i} href="#" aria-label={`Jersey Fit on social ${i + 1}`}
                className="grid h-10 w-10 place-items-center rounded-full border border-border hover:bg-surface-2">
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <nav aria-label="Shop links">
          <h3 className="text-sm tracking-widest">Shop</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link to="/shop" search={{ category: c.slug }} className="hover:text-foreground">{c.label}</Link>
              </li>
            ))}
            <li><Link to="/shop" search={{ category: TOP_WEAR_CATEGORY.slug }} className="hover:text-foreground">{TOP_WEAR_CATEGORY.label}</Link></li>
          </ul>
        </nav>

        <nav aria-label="Company links">
          <h3 className="text-sm tracking-widest">Company</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/about" className="hover:text-foreground">About Us</Link></li>
            <li><Link to="/" hash="services" className="hover:text-foreground">Services</Link></li>
            <li><Link to="/" hash="factory" className="hover:text-foreground">Our Factory</Link></li>
            <li><Link to="/customers" className="hover:text-foreground">Our Customers</Link></li>
            <li><Link to="/contact" className="hover:text-foreground">Contact</Link></li>
          </ul>
        </nav>

        <div>
          <h3 className="text-sm tracking-widest">Get in touch</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li className="flex gap-2"><Phone className="h-4 w-4 shrink-0 text-lime" /> +91 98765 43210</li>
            <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0 text-accent" /> hello@jerseyfit.in</li>
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-primary" /> Plot 42, Textile Park, Tirupur, TN 641604</li>
          </ul>
        </div>
      </div>
    
{/* Parent company trust strip */}
<div className="relative overflow-hidden border-t border-white/10 bg-gradient-to-r from-[#111318] via-[#171a20] to-[#111318]">
  {/* Subtle decorative accent */}
  <div className="pointer-events-none absolute -left-20 top-0 h-40 w-40 rounded-full bg-lime/10 blur-3xl" />

  <div className="shell relative flex flex-col items-center gap-6 py-9 text-center sm:flex-row sm:gap-8 sm:text-left">

    {/* Parent company logo */}
    <a
      href={PARENT.website}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Visit ${PARENT.name}`}
      className="group shrink-0"
    >
      <div className="flex h-[120px] w-[210px] items-center justify-center rounded-xl border border-white/70 bg-white px-5 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.25)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_12px_35px_rgba(0,0,0,0.4)]">
        <img
          src={PARENT.logo}
          alt={PARENT.name}
          className="max-h-full max-w-full object-contain"
        />
      </div>
    </a>

    {/* Parent company information */}
    <div className="min-w-0 flex-1">
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
        <span className="text-[10px] font-black uppercase tracking-[0.22em] text-lime">
          Our Parent Company
        </span>

        <span className="h-1 w-1 rounded-full bg-lime/70" />

        <span className="text-[10px] font-medium uppercase tracking-wider text-white/50">
          Official Brand Relationship
        </span>
      </div>

      <p className="text-sm leading-7 text-white/65">
        <span className="font-bold text-white">Jersey Fit</span> is a
        specialised sportswear brand owned and operated by{" "}
        <a
          href={PARENT.website}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-white transition hover:text-lime"
        >
          {PARENT.name}
        </a>
        . Our parent company provides the business backing and support behind
        the Jersey Fit brand.
      </p>
    </div>

    {/* Website button */}
    <a
      href={PARENT.website}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-lime/40 bg-lime/10 px-5 py-3 text-[11px] font-black uppercase tracking-wider text-lime transition duration-300 hover:border-lime hover:bg-lime hover:text-black"
    >
      Visit Arrheniux Website
      <span className="transition-transform duration-300 group-hover:translate-x-1">
        →
      </span>
    </a>
  </div>
</div>

      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
      © {new Date().getFullYear()} Jersey Fit, a brand of Arrheniux Enterprises. All rights reserved.
      </div>
    </footer>
  );
}
