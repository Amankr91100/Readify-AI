import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Upload, Plus, FileText } from "lucide-react";

export function UploadDialog({ onUploaded }: { onUploaded: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const [busy, setBusy] = useState(false);

  const onDrop = useCallback((accepted: File[]) => {
    const f = accepted[0];
    if (!f) return;
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  }, [title]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
  });

  const reset = () => {
    setFile(null);
    setTitle("");
    setAuthor("");
    setCategory("");
    setTags("");
  };

  const handleUpload = async () => {
    if (!file || !user || !title.trim()) {
      toast.error("Pick a PDF and a title");
      return;
    }
    setBusy(true);
    try {
      const path = `${user.id}/${crypto.randomUUID()}-${file.name}`;
      const { error: upErr } = await supabase.storage
        .from("books")
        .upload(path, file, { contentType: "application/pdf" });
      if (upErr) throw upErr;

      const { error: insErr } = await supabase.from("books").insert({
        user_id: user.id,
        title: title.trim(),
        author: author.trim() || null,
        category: category.trim() || null,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        file_path: path,
        file_size: file.size,
      });
      if (insErr) throw insErr;

      toast.success("Book added to your library");
      setOpen(false);
      reset();
      onUploaded();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-1.5 h-4 w-4" /> Add book
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            Add a new book
          </DialogTitle>
        </DialogHeader>

        <motion.div
          {...(getRootProps() as object)}
          animate={{
            borderColor: isDragActive
              ? "var(--primary)"
              : "var(--border)",
            backgroundColor: isDragActive
              ? "color-mix(in oklab, var(--primary) 8%, transparent)"
              : "transparent",
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors"
        >
          <input {...getInputProps()} />
          {file ? (
            <div className="flex flex-col items-center gap-2">
              <FileText className="h-10 w-10 text-primary" />
              <p className="font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">Drop your PDF here</p>
              <p className="text-xs text-muted-foreground">
                or click to browse · max 50MB
              </p>
            </div>
          )}
        </motion.div>

        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="t">Title</Label>
            <Input id="t" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="a">Author</Label>
              <Input id="a" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c">Category</Label>
              <Input id="c" placeholder="Fiction, Tech…" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tg">Tags (comma separated)</Label>
            <Input id="tg" placeholder="philosophy, classic" value={tags} onChange={(e) => setTags(e.target.value)} />
          </div>
        </div>

        <Button onClick={handleUpload} disabled={busy || !file}>
          {busy ? "Uploading…" : "Add to library"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}