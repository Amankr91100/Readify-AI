import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { Sparkles, Send, Loader2 } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

export function AiPanel({
  bookId,
  bookTitle,
  bookAuthor,
  bookText,
  initialSummary,
  onSummary,
}: {
  bookId: string;
  bookTitle: string;
  bookAuthor: string | null;
  bookText: string;
  initialSummary: string | null;
  onSummary: (s: string) => void;
}) {
  const [tab, setTab] = useState<"summary" | "chat">("summary");
  const [summary, setSummary] = useState(initialSummary ?? "");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");

  const callAi = async (body: object) => {
    const { data, error } = await supabase.functions.invoke("book-ai", { body });
    if (error) throw error;
    if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
    return (data as { content: string }).content;
  };

  const generateSummary = async () => {
    if (!bookText) {
      toast.error("Book text not ready yet — please wait a moment.");
      return;
    }
    setBusy(true);
    try {
      const content = await callAi({
        mode: "summary",
        bookTitle,
        bookAuthor,
        bookText,
      });
      setSummary(content);
      onSummary(content);
      await supabase.from("books").update({ ai_summary: content }).eq("id", bookId);
      toast.success("Summary ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI failed");
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const q = input.trim();
    if (!q || busy) return;
    setInput("");
    const next = [...messages, { role: "user" as const, content: q }];
    setMessages(next);
    setBusy(true);
    try {
      const content = await callAi({
        mode: "chat",
        bookTitle,
        bookAuthor,
        bookText,
        question: q,
        history: messages,
      });
      setMessages([...next, { role: "assistant", content }]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="flex h-[80vh] flex-col rounded-xl border border-border bg-card shelf-shadow">
      <div className="flex items-center gap-1 border-b border-border p-2">
        {(["summary", "chat"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
              tab === t ? "bg-primary text-primary-foreground" : "hover:bg-secondary"
            }`}
          >
            {t === "summary" ? "AI Summary" : "Chat with book"}
          </button>
        ))}
      </div>

      {tab === "summary" ? (
        <div className="flex flex-1 flex-col">
          <ScrollArea className="flex-1 p-4">
            {summary ? (
              <div className="prose prose-sm max-w-none whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">
                {summary}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                <Sparkles className="h-8 w-8 text-[var(--gold)]" />
                <p className="text-sm">
                  Generate an AI summary with key themes, takeaways, and quotes.
                </p>
              </div>
            )}
          </ScrollArea>
          <div className="border-t border-border p-3">
            <Button onClick={generateSummary} disabled={busy} className="w-full">
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {summary ? "Regenerate summary" : "Generate summary"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-3">
              {messages.length === 0 && (
                <div className="text-center text-sm text-muted-foreground">
                  Ask anything about this book — characters, themes, ideas.
                </div>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[90%] whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-lg px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {m.content}
                </div>
              ))}
              {busy && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Thinking…
                </div>
              )}
            </div>
          </ScrollArea>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex gap-2 border-t border-border p-3"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question…"
              disabled={busy}
            />
            <Button type="submit" size="icon" disabled={busy || !input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </aside>
  );
}