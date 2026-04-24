import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { motion } from "framer-motion";
import { BookOpen, Sparkles, MessageSquareText, Library } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/library" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <BookOpen className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-semibold tracking-tight">
            Folio
          </span>
        </div>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link to="/auth">Sign in</Link>
          </Button>
          <Button asChild>
            <Link to="/auth">Get started</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        <section className="grid gap-12 py-16 md:grid-cols-2 md:py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex flex-col justify-center"
          >
            <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs uppercase tracking-widest text-muted-foreground">
              <Sparkles className="h-3 w-3 text-[var(--gold)]" />
              AI-powered reading
            </span>
            <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              Your library,
              <br />
              <span className="italic text-[var(--burgundy)]">reimagined.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Upload your e-books, organize them on a beautiful shelf, and let AI
              summarize, recommend, and answer questions from inside the pages.
            </p>
            <div className="mt-8 flex gap-3">
              <Button asChild size="lg">
                <Link to="/auth">Start reading free</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#features">See features</a>
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="relative"
          >
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-border bg-card p-5 shelf-shadow">
              {[
                { c: "var(--primary)", t: "The Quiet" },
                { c: "var(--burgundy)", t: "Wild Bloom" },
                { c: "var(--gold)", t: "Atlas" },
                { c: "oklch(0.4 0.06 230)", t: "Midnight" },
                { c: "var(--primary)", t: "Origins" },
                { c: "var(--burgundy)", t: "Ember" },
              ].map((b, i) => (
                <motion.div
                  key={i}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 + i * 0.08 }}
                  className="aspect-[2/3] rounded-md p-3 text-xs font-display text-white shelf-shadow"
                  style={{ background: b.c as string }}
                >
                  <div className="opacity-70">No. {i + 1}</div>
                  <div className="mt-8 text-base leading-tight">{b.t}</div>
                </motion.div>
              ))}
            </div>
            <div className="mx-auto mt-1 h-3 w-[95%] rounded-b-md bg-[color-mix(in_oklab,var(--ink)_15%,transparent)]" />
          </motion.div>
        </section>

        <section id="features" className="grid gap-6 py-16 md:grid-cols-3">
          {[
            {
              icon: Library,
              title: "Beautiful bookshelf",
              text: "Drag-and-drop uploads, covers, tags, and categories — your library, looking like one.",
            },
            {
              icon: Sparkles,
              title: "AI summaries",
              text: "Generate themes, takeaways, and quote pulls from any PDF in seconds.",
            },
            {
              icon: MessageSquareText,
              title: "Chat with the book",
              text: "Ask questions and get grounded answers from inside the pages.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-xl border border-border bg-card p-6 shelf-shadow"
            >
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-display text-xl">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </section>

        <footer className="border-t border-border py-10 text-center text-sm text-muted-foreground">
          Folio · A warm, intelligent home for your books.
        </footer>
      </main>
    </div>
  );
}