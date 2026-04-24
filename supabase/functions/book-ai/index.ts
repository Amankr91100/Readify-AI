// Lovable AI gateway - book summary + chat
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { mode, bookTitle, bookAuthor, bookText, question, history } =
      await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const truncated = (bookText ?? "").slice(0, 12000);

    let systemPrompt = "";
    let userMessage = "";

    if (mode === "summary") {
      systemPrompt =
        "You are an expert literary analyst. Produce concise, beautiful book summaries in markdown with sections: Overview, Key Themes, Main Takeaways, Memorable Quotes.";
      userMessage = `Summarize the book "${bookTitle}"${
        bookAuthor ? ` by ${bookAuthor}` : ""
      }. Excerpt:\n\n${truncated}`;
    } else if (mode === "chat") {
      systemPrompt = `You are a knowledgeable reading companion helping the user understand "${bookTitle}"${
        bookAuthor ? ` by ${bookAuthor}` : ""
      }. Answer using the book excerpt below. If the answer isn't in the excerpt, say so honestly and offer general insight. Keep replies friendly and concise.\n\nBOOK EXCERPT:\n${truncated}`;
      userMessage = question;
    } else {
      throw new Error("Invalid mode");
    }

    const messages = [
      { role: "system", content: systemPrompt },
      ...(history ?? []),
      { role: "user", content: userMessage },
    ];

    const resp = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages,
        }),
      },
    );

    if (!resp.ok) {
      if (resp.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again shortly." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (resp.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Add credits in Settings." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const err = await resp.text();
      console.error("AI gateway error", resp.status, err);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content ?? "";
    return new Response(JSON.stringify({ content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("book-ai error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});