import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { Button, Modal } from "@/components/ui/kit";
import type { CartItem } from "@/types";

function decodeDataUrl(dataUrl: string): string {
  const [head = "", body = ""] = dataUrl.split(",");
  if (!head.includes(";base64")) return decodeURIComponent(body);
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

function parseCsv(text: string): string[][] {
  return text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => l.split(",").map((c) => c.trim()));
}

export function ItemPreview({ item }: { item: CartItem }) {
  const [open, setOpen] = useState(false);
  const isCsv = !!item.rosterFile && /\.csv$/i.test(item.rosterFile.name);

  const table = useMemo<string[][] | null>(() => {
    if (!open) return null;
    if (isCsv && item.rosterFile) {
      try { return parseCsv(decodeDataUrl(item.rosterFile.dataUrl)); } catch { /* fall through */ }
    }
    if (item.rows.length)
      return [["#", "Size", "Name", "Number"], ...item.rows.map((r, i) => [String(i + 1), r.size, r.name || "—", r.number || "—"])];
    return null;
  }, [open, isCsv, item]);

  if (!item.logo && !item.rosterFile && !item.rows.length) return null;

  return (
    <>
      <Button size="sm" variant="outline" className="mt-2" onClick={() => setOpen(true)}>
        <Eye className="h-3.5 w-3.5" /> Preview
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Order preview" wide>
        <p className="text-sm font-extrabold">{item.name}</p>

        {item.logo ? (
          <div className="mt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Uploaded logo</p>
            <img src={item.logo} alt="Uploaded logo" className="mt-2 max-h-48 rounded-xl border border-border bg-background object-contain p-2" />
          </div>
        ) : null}

        {table ? (
          <div className="mt-5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {isCsv ? `CSV: ${item.rosterFile?.name}` : "Name & number list"}
            </p>
            <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-surface-2">
                  <tr>{(table[0] ?? []).map((h, i) => <th key={i} className="px-3 py-2 font-bold uppercase">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {table.slice(1).map((row, r) => (
                    <tr key={r} className="border-t border-border">
                      {row.map((c, i) => <td key={i} className="px-3 py-2">{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : item.rosterFile ? (
          <p className="mt-5 text-sm text-muted-foreground">Roster file attached: <b>{item.rosterFile.name}</b> (Excel/PDF files can't be previewed here; our team prints from it).</p>
        ) : null}
      </Modal>
    </>
  );
}