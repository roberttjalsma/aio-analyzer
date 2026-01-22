"use client";

import { use } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Play, Settings2 } from "lucide-react";
import Link from "next/link";
import { KeywordsTab } from "@/components/projects/keywords-tab";
import { PagesTab } from "@/components/projects/pages-tab";
import { DomainsTab } from "@/components/projects/domains-tab";
import { AnalysisTab } from "@/components/projects/analysis-tab";
import { LlmMentionsTab } from "@/components/projects/llm-mentions-tab";
import { SuggestionsTab } from "@/components/projects/suggestions-tab";

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const project = useQuery(api.projects.getWithDetails, {
    id: id as Id<"projects">,
  });

  if (project === undefined) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (project === null) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <h2 className="text-xl font-semibold">Project not found</h2>
        <p className="text-muted-foreground">
          The project you&apos;re looking for doesn&apos;t exist.
        </p>
        <Link href="/projects">
          <Button className="mt-4" variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Projects
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/projects">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{project.name}</h1>
            {project.description && (
              <p className="text-muted-foreground">{project.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Settings2 className="mr-2 h-4 w-4" />
            Configure
          </Button>
          <Button size="sm">
            <Play className="mr-2 h-4 w-4" />
            Run Analysis
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Keywords"
          value={project.keywords.length}
          description="Search terms to analyze"
        />
        <StatCard
          label="Pages"
          value={project.pages.length}
          description="Focus pages for optimization"
        />
        <StatCard
          label="Target Domains"
          value={project.targetDomains.length}
          description="Domains to track"
        />
        <StatCard
          label="Last Run"
          value="-"
          description="No analysis run yet"
        />
      </div>

      <Tabs defaultValue="keywords" className="space-y-4">
        <TabsList>
          <TabsTrigger value="keywords">
            Keywords ({project.keywords.length})
          </TabsTrigger>
          <TabsTrigger value="pages">
            Pages ({project.pages.length})
          </TabsTrigger>
          <TabsTrigger value="domains">
            Target Domains ({project.targetDomains.length})
          </TabsTrigger>
          <TabsTrigger value="analysis">Analysis Results</TabsTrigger>
          <TabsTrigger value="llm-mentions">LLM Mentions</TabsTrigger>
          <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
        </TabsList>

        <TabsContent value="keywords">
          <KeywordsTab projectId={project._id} keywords={project.keywords} pages={project.pages} />
        </TabsContent>

        <TabsContent value="pages">
          <PagesTab projectId={project._id} pages={project.pages} />
        </TabsContent>

        <TabsContent value="domains">
          <DomainsTab
            projectId={project._id}
            domains={project.targetDomains}
          />
        </TabsContent>

        <TabsContent value="analysis">
          <AnalysisTab projectId={project._id} />
        </TabsContent>

        <TabsContent value="llm-mentions">
          <LlmMentionsTab projectId={project._id} />
        </TabsContent>

        <TabsContent value="suggestions">
          <SuggestionsTab projectId={project._id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number | string;
  description: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}
