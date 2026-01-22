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
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Globe, X } from "lucide-react";
import { toast } from "sonner";

interface TargetDomain {
  _id: Id<"targetDomains">;
  domain: string;
  mentionTerms: string[];
  createdAt: number;
}

interface DomainsTabProps {
  projectId: Id<"projects">;
  domains: TargetDomain[];
}

export function DomainsTab({ projectId, domains }: DomainsTabProps) {
  const [newDomain, setNewDomain] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const createDomain = useMutation(api.targetDomains.create);
  const removeDomain = useMutation(api.targetDomains.remove);
  const removeMentionTerm = useMutation(api.targetDomains.removeMentionTerm);
  const addMentionTerm = useMutation(api.targetDomains.addMentionTerm);

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim()) return;

    // Clean up domain input
    let domain = newDomain.trim().toLowerCase();
    domain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

    setIsAdding(true);
    try {
      await createDomain({
        projectId,
        domain,
      });
      setNewDomain("");
      toast.success("Target domain added");
    } catch (error) {
      toast.error("Failed to add domain");
      console.error(error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveDomain = async (id: Id<"targetDomains">) => {
    try {
      await removeDomain({ id });
      toast.success("Domain removed");
    } catch (error) {
      toast.error("Failed to remove domain");
      console.error(error);
    }
  };

  const handleRemoveTerm = async (domainId: Id<"targetDomains">, term: string) => {
    try {
      await removeMentionTerm({ id: domainId, term });
      toast.success("Mention term removed");
    } catch (error) {
      toast.error("Failed to remove term");
      console.error(error);
    }
  };

  const handleAddTerm = async (domainId: Id<"targetDomains">, term: string) => {
    if (!term.trim()) return;
    try {
      await addMentionTerm({ id: domainId, term: term.trim() });
      toast.success("Mention term added");
    } catch (error) {
      toast.error("Failed to add term");
      console.error(error);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Target Domains</CardTitle>
        <CardDescription>
          Add domains you want to track in AI Overviews. Mention terms are used
          to detect when your brand is mentioned in AI responses.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleAddDomain} className="flex gap-2">
          <Input
            placeholder="Enter a domain (e.g., example.com)"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={isAdding || !newDomain.trim()}>
            <Plus className="mr-2 h-4 w-4" />
            Add
          </Button>
        </form>

        {domains.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Globe className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              No target domains yet. Add domains you want to track.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Domain</TableHead>
                <TableHead>Mention Terms</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {domains.map((domain) => (
                <TableRow key={domain._id}>
                  <TableCell className="font-medium">{domain.domain}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {domain.mentionTerms.map((term) => (
                        <Badge
                          key={term}
                          variant="secondary"
                          className="flex items-center gap-1"
                        >
                          {term}
                          <button
                            onClick={() => handleRemoveTerm(domain._id, term)}
                            className="ml-1 hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                      <AddTermInput
                        onAdd={(term) => handleAddTerm(domain._id, term)}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(domain.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveDomain(domain._id)}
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

function AddTermInput({ onAdd }: { onAdd: (term: string) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onAdd(value.trim());
      setValue("");
      setIsEditing(false);
    }
  };

  if (!isEditing) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-xs"
        onClick={() => setIsEditing(true)}
      >
        <Plus className="mr-1 h-3 w-3" />
        Add term
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="inline-flex">
      <Input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          if (!value.trim()) setIsEditing(false);
        }}
        className="h-6 w-24 px-2 text-xs"
        placeholder="Term..."
      />
    </form>
  );
}
