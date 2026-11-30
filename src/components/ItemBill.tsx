import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { inr } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { CartItem } from "@/types";

/** Small "View bill" toggle that shows the same live-bill breakdown as the product page. */
export function ItemBill({ item, className }: { item: CartItem; className?: string }) {
  const [open, setOpen] = useState(false);

  const qty = item.totalQty;
  const productTotal = item.productSubtotal ?? item.unitPrice * qty;
  const pct = item.discountPct ?? 0;
  const discountAmt = item.discountAmount ?? Math.round((productTotal * pct) / 100);
  const afterDiscount = productTotal - discountAmt;
  const printTotal = item.printTotal ?? Math.max(0, item.lineTotal - afterDiscount);
  const total = item.lineTotal;
  const perPc = item.perPiece ?? (qty ? Math.round(total / qty) : 0);
  const unit = qty ? Math.round(productTotal / qty) : 0;
  const perPrint = qty ? Math.round(printTotal / qty) : 0;

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-accent hover:text-foreground"
      >
        {open ? "Hide bill" : "View bill"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="mt-3 rounded-xl border border-border bg-surface/50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Live total bill</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Product ({qty} × {inr(unit)})</dt>
              <dd className="shrink-0 font-bold">{inr(productTotal)}</dd>
            </div>
            {pct ? (
              <>
                <div className="flex justify-between gap-4">
                  <dt className="text-lime">Bulk discount ({pct}%)</dt>
                  <dd className="shrink-0 font-bold text-lime">− {inr(discountAmt)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Product after discount</dt>
                  <dd className="shrink-0 font-bold">{inr(afterDiscount)}</dd>
                </div>
              </>
            ) : null}
            {printTotal > 0 ? (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Print ({qty} × {inr(perPrint)})</dt>
                <dd className="shrink-0 font-bold">{inr(printTotal)}</dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
              <dt className="text-sm font-extrabold uppercase">Total</dt>
              <dd className="display shrink-0 text-2xl text-gradient">{inr(total)}</dd>
            </div>
            {qty ? (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Per piece ({inr(total)} ÷ {qty})</dt>
                <dd className="shrink-0 font-bold text-lime">{inr(perPc)}/pc</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}