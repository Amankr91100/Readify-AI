import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { PdfReader } from "@/components/PdfReader";
import { AiPanel } from "@/components/AiPanel";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Coffee,
  Bookmark,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

type Book = {
  id: string;
  title: string;
  author: string | null;
  file_path: string;
  total_pages: number | null;
  current_page: number;
  ai_summary: string | null;
};

type Bookmark = {
  id: string;
  page: number;
  note: string | null;
};

export const Route = createFileRoute("/read/$bookId")({
  component: ReaderPage,
});

function ReaderPage() {
  const { bookId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [book, setBook] = useState<Book | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [theme, setTheme] = useState<"light" | "sepia" | "dark">("sepia");
  const [bookText, setBookText] = useState("");
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id,title,author,file_path,total_pages,current_page,ai_summary")
        .eq("id", bookId)
        .maybeSingle();
      if (error || !data) {
        toast.error("Book not found");
        navigate({ to: "/library" });
        return;
      }
      setBook(data as Book);
      setPage(data.current_page || 1);
      setTotalPages(data.total_pages ?? null);

      const { data: signed } = await supabase.storage
        .from("books")
        .createSignedUrl(data.file_path, 60 * 60);
      if (signed?.signedUrl) setFileUrl(signed.signedUrl);

      const { data: bms } = await supabase
        .from("bookmarks")
        .select("id,page,note")
        .eq("book_id", bookId)
        .order("page");
      setBookmarks((bms ?? []) as Bookmark[]);
    })();
  }, [bookId, user, navigate]);

  // Auto-save progress (debounced)
  useEffect(() => {
    if (!book || !totalPages) return;
    const t = setTimeout(() => {
      const progress = (page / totalPages) * 100;
      supabase
        .from("books")
        .update({
          current_page: page,
          progress,
          total_pages: totalPages,
          last_read_at: new Date().toISOString(),
        })
        .eq("id", book.id);
    }, 800);
    return () => clearTimeout(t);
  }, [page, totalPages, book]);

  const onLoaded = useCallback((n: number) => setTotalPages(n), []);
  const onText = useCallback((t: string) => setBookText(t), []);

  const addBookmark = async () => {
    if (!user || !book) return;
    const { data, error } = await supabase
      .from("bookmarks")
      .insert({ user_id: user.id, book_id: book.id, page })
      .select("id,page,note")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setBookmarks((b) => [...b, data as Bookmark].sort((a, c) => a.page - c.page));
    toast.success(`Bookmarked page ${page}`);
  };

  const removeBookmark = async (id: string) => {
    await supabase.from("bookmarks").delete().eq("id", id);
    setBookmarks((b) => b.filter((x) => x.id !== id));
  };

  const removeBook = async () => {
    if (!book) return;
    if (!confirm(`Delete "${book.title}" from your library?`)) return;
    await supabase.storage.from("books").remove([book.file_path]);
    await supabase.from("books").delete().eq("id", book.id);
    toast.success("Removed");
    navigate({ to: "/library" });
  };

  if (!book || !fileUrl) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <div className="flex items-center justify-center py-32 text-muted-foreground">
          Opening book…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Button asChild variant="ghost" size="sm">
              <Link to="/library">
                <ArrowLeft className="mr-1 h-4 w-4" /> Library
              </Link>
            </Button>
            <h1 className="mt-1 truncate font-display text-2xl font-semibold">
              {book.title}
            </h1>
            {book.author && (
              <p className="text-sm text-muted-foreground">{book.author}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ToolbarButton
              active={theme === "light"}
              onClick={() => setTheme("light")}
              icon={<Sun className="h-4 w-4" />}
            />
            <ToolbarButton
              active={theme === "sepia"}
              onClick={() => setTheme("sepia")}
              icon={<Coffee className="h-4 w-4" />}
            />
            <ToolbarButton
              active={theme === "dark"}
              onClick={() => setTheme("dark")}
              icon={<Moon className="h-4 w-4" />}
            />
            <div className="mx-1 h-5 w-px bg-border" />
            <Button size="sm" variant="outline" onClick={() => setScale((s) => Math.max(0.6, s - 0.1))}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="w-10 text-center text-xs">{Math.round(scale * 100)}%</span>
            <Button size="sm" variant="outline" onClick={() => setScale((s) => Math.min(1.6, s + 0.1))}>
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={addBookmark}>
              <Bookmark className="mr-1 h-4 w-4" /> Bookmark
            </Button>
            <Button size="sm" variant="ghost" onClick={removeBook}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            <PdfReader
              fileUrl={fileUrl}
              page={page}
              scale={scale}
              theme={theme}
              onLoaded={onLoaded}
              onTextExtracted={onText}
            />
            <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-card p-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <div className="text-sm text-muted-foreground">
                Page {page} {totalPages ? `of ${totalPages}` : ""}
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={!!totalPages && page >= totalPages}
                onClick={() => setPage((p) => (totalPages ? Math.min(totalPages, p + 1) : p + 1))}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {bookmarks.length > 0 && (
              <div className="mt-4 rounded-lg border border-border bg-card p-3">
                <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Bookmarks
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {bookmarks.map((bm) => (
                    <span
                      key={bm.id}
                      className="group inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs"
                    >
                      <button onClick={() => setPage(bm.page)} className="font-medium">
                        p. {bm.page}
                      </button>
                      <button
                        onClick={() => removeBookmark(bm.id)}
                        className="opacity-0 transition-opacity group-hover:opacity-100"
                        aria-label="Remove bookmark"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <AiPanel
            bookId={book.id}
            bookTitle={book.title}
            bookAuthor={book.author}
            bookText={bookText}
            initialSummary={book.ai_summary}
            onSummary={(s) => setBook({ ...book, ai_summary: s })}
          />
        </div>
      </main>
    </div>
  );
}

function ToolbarButton({
  active,
  onClick,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card hover:bg-secondary"
      }`}
    >
      {icon}
    </button>
  );
}