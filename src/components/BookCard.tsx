import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Sparkles, Download, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const PALETTE = [
  "var(--primary)",
  "var(--burgundy)",
  "oklch(0.4 0.06 230)",
  "oklch(0.45 0.08 50)",
  "oklch(0.35 0.09 320)",
];

function colorFor(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export type BookSummary = {
  id: string;
  title: string;
  author: string | null;
  category: string | null;
  progress: number;
  ai_summary: string | null;
  file_path?: string | null;
};

export function BookCard({ book, index }: { book: BookSummary; index: number }) {
  const color = colorFor(book.id);

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!book.file_path) {
      toast.error("File not available");
      return;
    }
    const { data, error } = await supabase.storage
      .from("books")
      .createSignedUrl(book.file_path, 60 * 5, {
        download: `${book.title}.pdf`,
      });
    if (error || !data?.signedUrl) {
      toast.error("Could not prepare download");
      return;
    }
    const a = document.createElement("a");
    a.href = data.signedUrl;
    a.download = `${book.title}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="group block">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.04 }}
        whileHover={{ y: -6 }}
        className="relative aspect-[2/3] overflow-hidden rounded-md p-4 text-white shelf-shadow"
        style={{ background: color }}
      >
        {book.ai_summary && (
          <div className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--gold)] text-[10px] font-semibold text-[var(--ink)]" title="AI summary ready">
            <Sparkles className="h-3 w-3" />
          </div>
        )}
        <div className="text-[10px] uppercase tracking-widest opacity-70">
          {book.category || "Library"}
        </div>
        <div className="mt-6 font-display text-xl leading-tight line-clamp-4">
          {book.title}
        </div>
        <div className="absolute bottom-3 left-4 right-4 text-xs opacity-80">
          {book.author || "Unknown author"}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/20">
          <div
            className="h-full bg-[var(--gold)]"
            style={{ width: `${Math.min(100, Math.max(0, book.progress))}%` }}
          />
        </div>

        {/* Hover overlay with actions */}
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
          <Link
            to="/read/$bookId"
            params={{ bookId: book.id }}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--gold)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:brightness-95"
          >
            <BookOpen className="h-3.5 w-3.5" /> Read
          </Link>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"
          >
            <Download className="h-3.5 w-3.5" /> Download
          </button>
        </div>
      </motion.div>
      <div className="mt-2 flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>{Math.round(book.progress)}% read</span>
        <div className="flex items-center gap-2">
          <Link
            to="/read/$bookId"
            params={{ bookId: book.id }}
            className="inline-flex items-center gap-1 hover:text-foreground"
            title="Open reader"
          >
            <BookOpen className="h-3 w-3" /> Read
          </Link>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1 hover:text-foreground"
            title="Download PDF"
          >
            <Download className="h-3 w-3" /> Save
          </button>
        </div>
      </div>
    </div>
  );
}