import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { UploadDialog } from "@/components/UploadDialog";
import { BookCard, type BookSummary } from "@/components/BookCard";
import { DiscoverBooks } from "@/components/DiscoverBooks";
import { Input } from "@/components/ui/input";
import { Search, BookMarked } from "lucide-react";
import { motion } from "motion/react";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [{ title: "Your Library · Folio" }],
  }),
  component: LibraryPage,
});

function LibraryPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const refresh = async () => {
    if (!user) return;
    setFetching(true);
    const { data, error } = await supabase
      .from("books")
      .select("id,title,author,category,progress,ai_summary,file_path,created_at")
      .order("created_at", { ascending: false });
    if (!error && data) setBooks(data as BookSummary[]);
    setFetching(false);
  };

  useEffect(() => {
    if (user) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => b.category && set.add(b.category));
    return ["All", ...Array.from(set)];
  }, [books]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return books.filter((b) => {
      const matchQ =
        !q ||
        b.title.toLowerCase().includes(q) ||
        (b.author ?? "").toLowerCase().includes(q);
      const matchC = activeCategory === "All" || b.category === activeCategory;
      return matchQ && matchC;
    });
  }, [books, query, activeCategory]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <p className="text-sm uppercase tracking-widest text-muted-foreground">
              Your library
            </p>
            <h1 className="font-display text-4xl font-semibold tracking-tight">
              {books.length === 0
                ? "Build your shelf."
                : `${books.length} ${books.length === 1 ? "book" : "books"} on the shelf`}
            </h1>
          </div>
          <UploadDialog onUploaded={refresh} />
        </motion.div>

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title or author…"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setActiveCategory(c)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  activeCategory === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:bg-secondary"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {fetching ? (
          <div className="text-muted-foreground">Loading your shelf…</div>
        ) : filtered.length === 0 ? (
          <EmptyState hasBooks={books.length > 0} />
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filtered.map((b, i) => (
              <BookCard key={b.id} book={b} index={i} />
            ))}
          </div>
        )}

        <DiscoverBooks />
      </main>
    </div>
  );
}

function EmptyState({ hasBooks }: { hasBooks: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 py-20 text-center">
      <BookMarked className="h-10 w-10 text-muted-foreground" />
      <h3 className="mt-4 font-display text-2xl">
        {hasBooks ? "No books match" : "Your shelf awaits"}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {hasBooks
          ? "Try a different search or category."
          : "Upload your first PDF and let Folio bring it to life with AI."}
      </p>
    </div>
  );
}