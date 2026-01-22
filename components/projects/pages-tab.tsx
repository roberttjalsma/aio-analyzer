"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, FileText, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface Page {
  _id: Id<"pages">;
  url: string;
  title?: string;
  createdAt: number;
}

interface PagesTabProps {
  projectId: Id<"projects">;
  pages: Page[];
}

export function PagesTab({ projectId, pages }: PagesTabProps) {
  const [newUrl, setNewUrl] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const createPage = useMutation(api.pages.create);
  const removePage = useMutation(api.pages.remove);

  const handleAddPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;

    // Basic URL validation
    let url = newUrl.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }

    setIsAdding(true);
    try {
      await createPage({
        projectId,
        url,
      });
      setNewUrl("");
      toast.success("Page added");
    } catch (error) {
      toast.error("Failed to add page");
      console.error(error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemovePage = async (id: Id<"pages">) => {
    try {
      await removePage({ id });
      toast.success("Page removed");
    } catch (error) {
      toast.error("Failed to remove page");
      console.error(error);
    }
  };

  const extractDomain = (url: string) => {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Focus Pages</CardTitle>
        <CardDescription>
          Add URLs that you want to optimize. These pages will be used as
          targets for optimization suggestions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleAddPage} className="flex gap-2">
          <Input
            placeholder="Enter a page URL (e.g., https://example.com/page)"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={isAdding || !newUrl.trim()}>
            <Plus className="mr-2 h-4 w-4" />
            Add
          </Button>
        </form>

        {pages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <FileText className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              No pages yet. Add URLs you want to optimize.
            </p>
            <p className="text-xs text-muted-foreground">
              Pages are optional but required for optimization suggestions.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>URL</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pages.map((page) => (
                <TableRow key={page._id}>
                  <TableCell className="max-w-[300px] truncate font-medium">
                    {page.url}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {extractDomain(page.url)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(page.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <a
                        href={page.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button variant="ghost" size="icon">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemovePage(page._id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
