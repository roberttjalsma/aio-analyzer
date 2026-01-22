"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Search, FileText } from "lucide-react";
import { toast } from "sonner";

interface Keyword {
  _id: Id<"keywords">;
  keyword: string;
  focusPageId?: Id<"pages">;
  createdAt: number;
}

interface Page {
  _id: Id<"pages">;
  url: string;
  title?: string;
}

interface KeywordsTabProps {
  projectId: Id<"projects">;
  keywords: Keyword[];
  pages?: Page[];
}

export function KeywordsTab({ projectId, keywords, pages = [] }: KeywordsTabProps) {
  const [newKeyword, setNewKeyword] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const createKeyword = useMutation(api.keywords.create);
  const removeKeyword = useMutation(api.keywords.remove);
  const setFocusPage = useMutation(api.keywords.setFocusPage);
  const clearFocusPage = useMutation(api.keywords.clearFocusPage);

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;

    setIsAdding(true);
    try {
      await createKeyword({
        projectId,
        keyword: newKeyword.trim(),
      });
      setNewKeyword("");
      toast.success("Keyword added");
    } catch (error) {
      toast.error("Failed to add keyword");
      console.error(error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveKeyword = async (id: Id<"keywords">) => {
    try {
      await removeKeyword({ id });
      toast.success("Keyword removed");
    } catch (error) {
      toast.error("Failed to remove keyword");
      console.error(error);
    }
  };

  const handleFocusPageChange = async (keywordId: Id<"keywords">, pageId: string) => {
    if (pageId === "none") {
      try {
        await clearFocusPage({ keywordId });
        toast.success("Focus page cleared");
      } catch (error) {
        toast.error("Failed to clear focus page");
        console.error(error);
      }
      return;
    }

    try {
      await setFocusPage({
        keywordId,
        focusPageId: pageId as Id<"pages">,
      });
      toast.success("Focus page updated");
    } catch (error) {
      toast.error("Failed to update focus page");
      console.error(error);
    }
  };

  const getPageLabel = (pageId?: Id<"pages">) => {
    if (!pageId) return "Not set";
    const page = pages.find(p => p._id === pageId);
    if (!page) return "Unknown page";
    try {
      const url = new URL(page.url);
      return url.pathname || page.url;
    } catch {
      return page.url;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Keywords</CardTitle>
        <CardDescription>
          Add keywords to analyze AI Overviews. Select a focus page for each keyword to get optimization suggestions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleAddKeyword} className="flex gap-2">
          <Input
            placeholder="Enter a keyword to analyze..."
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={isAdding || !newKeyword.trim()}>
            <Plus className="mr-2 h-4 w-4" />
            Add
          </Button>
        </form>

        {keywords.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Search className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              No keywords yet. Add your first keyword above.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Keyword</TableHead>
                <TableHead>Focus Page</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {keywords.map((keyword) => (
                <TableRow key={keyword._id}>
                  <TableCell className="font-medium">
                    {keyword.keyword}
                  </TableCell>
                  <TableCell>
                    {pages.length > 0 ? (
                      <Select
                        value={keyword.focusPageId || "none"}
                        onValueChange={(value) => handleFocusPageChange(keyword._id, value)}
                      >
                        <SelectTrigger className="w-[250px]">
                          <SelectValue placeholder="Select focus page">
                            <span className="flex items-center gap-2">
                              <FileText className="h-4 w-4" />
                              {getPageLabel(keyword.focusPageId)}
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            <span className="text-muted-foreground">No focus page</span>
                          </SelectItem>
                          {pages.map((page) => (
                            <SelectItem key={page._id} value={page._id}>
                              {page.title || page.url}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        Add pages first
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(keyword.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveKeyword(keyword._id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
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
