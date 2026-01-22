"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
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
import { Badge } from "@/components/ui/badge";
import {
  Play,
  BarChart3,
  Loader2,
  AlertCircle,
  CheckCircle,
  XCircle,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AnalysisTabProps {
  projectId: Id<"projects">;
}

interface AnalysisResult {
  keyword: string;
  aiOverview: {
    keyword: string;
    blocks: {
      blockIndex: number;
      text: string;
      citations: { position: number; domain: string; url: string; title?: string }[];
    }[];
  };
  domainAnalysis: {
    domain: string;
    blocks: {
      blockIndex: number;
      text: string;
      mentions: { term: string; startOffset: number; endOffset: number }[];
      citations: { position: number; domain: string; url: string; title?: string }[];
      hasMention: boolean;
      hasCitation: boolean;
      gapType: "A" | "B" | "C" | null;
    }[];
    summary: {
      totalBlocks: number;
      blocksWithMention: number;
      blocksWithCitation: number;
      gapACount: number;
      gapBCount: number;
      gapCCount: number;
    };
  }[];
}

export function AnalysisTab({ projectId }: AnalysisTabProps) {
  const { user } = useUser();
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<AnalysisResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const project = useQuery(api.projects.getWithDetails, { id: projectId });
  const settings = useQuery(
    api.appSettings.get,
    user?.id ? { userId: user.id } : "skip"
  );

  const storedResults = useQuery(api.analysis.getProjectResults, { projectId });
  const visibilitySummaries = useQuery(api.analysis.getVisibilitySummaries, {
    projectId,
  });

  const storeResults = useMutation(api.analysis.storeResults);
  const storeGapAnalysis = useMutation(api.analysis.storeGapAnalysis);
  const updateVisibilitySummary = useMutation(api.analysis.updateVisibilitySummary);
  const clearProjectResults = useMutation(api.analysis.clearProjectResults);

  const runAnalysis = async () => {
    if (!project) return;

    const keywords = project.keywords.map((k) => k.keyword);
    const targetDomains = project.targetDomains.map((d) => ({
      domain: d.domain,
      mentionTerms: d.mentionTerms,
    }));

    if (keywords.length === 0) {
      toast.error("Add at least one keyword to run analysis");
      return;
    }

    if (targetDomains.length === 0) {
      toast.error("Add at least one target domain to run analysis");
      return;
    }

    setIsRunning(true);
    setError(null);

    try {
      // Clear existing results
      await clearProjectResults({ projectId });

      const response = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords,
          targetDomains,
          environment: settings?.dataForSeoEnv || "sandbox",
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Analysis failed");
      }

      const data = await response.json();
      setResults(data.results);

      // Store results in Convex
      for (const result of data.results as AnalysisResult[]) {
        const keywordDoc = project.keywords.find(
          (k) => k.keyword === result.keyword
        );
        if (!keywordDoc) continue;

        // Store AI Overview result
        const resultId = await storeResults({
          projectId,
          keywordId: keywordDoc._id,
          environment: settings?.dataForSeoEnv || "sandbox",
          blocks: result.aiOverview.blocks,
          rawResponse: JSON.stringify(result.aiOverview),
        });

        // Store gap analysis for each domain
        for (const domainAnalysis of result.domainAnalysis) {
          const domainDoc = project.targetDomains.find(
            (d) => d.domain === domainAnalysis.domain
          );
          if (!domainDoc) continue;

          // Update visibility summary
          await updateVisibilitySummary({
            projectId,
            targetDomainId: domainDoc._id,
            totalMentions: domainAnalysis.summary.blocksWithMention,
            totalCitations: domainAnalysis.summary.blocksWithCitation,
            gapACount: domainAnalysis.summary.gapACount,
            gapBCount: domainAnalysis.summary.gapBCount,
            gapCCount: domainAnalysis.summary.gapCCount,
          });
        }
      }

      toast.success("Analysis completed successfully");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Analysis failed";
      setError(message);
      toast.error(message);
    } finally {
      setIsRunning(false);
    }
  };

  const displayResults = results || (storedResults?.length ? null : null);
  const hasStoredResults = storedResults && storedResults.length > 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Analysis Results</CardTitle>
              <CardDescription>
                AI Overview analysis with citations, mentions, and gap analysis
              </CardDescription>
            </div>
            <Button onClick={runAnalysis} disabled={isRunning}>
              {isRunning ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  {hasStoredResults ? "Re-run Analysis" : "Run Analysis"}
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          {!displayResults && !hasStoredResults && !isRunning && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BarChart3 className="h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">
                No analysis results yet
              </h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Add keywords and target domains, then run an analysis to see AI
                Overview results and gap analysis.
              </p>
            </div>
          )}

          {isRunning && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-4 text-sm text-muted-foreground">
                Fetching AI Overviews from DataForSEO...
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Visibility Summaries */}
      {visibilitySummaries && visibilitySummaries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>AI Visibility Summary</CardTitle>
            <CardDescription>
              Overview of your domain visibility in AI Overviews
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {visibilitySummaries.map((summary) => (
                <div
                  key={summary._id}
                  className="rounded-lg border p-4 space-y-3"
                >
                  <h4 className="font-semibold">{summary.domain}</h4>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded bg-muted p-2">
                      <div className="text-2xl font-bold">
                        {summary.totalMentions}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Mentions
                      </div>
                    </div>
                    <div className="rounded bg-muted p-2">
                      <div className="text-2xl font-bold">
                        {summary.totalCitations}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Citations
                      </div>
                    </div>
                    <div className="rounded bg-muted p-2">
                      <div className="text-2xl font-bold">
                        {summary.gapACount + summary.gapBCount + summary.gapCCount}
                      </div>
                      <div className="text-xs text-muted-foreground">Gaps</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="text-xs">
                      Gap A: {summary.gapACount}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      Gap B: {summary.gapBCount}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      Gap C: {summary.gapCCount}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Results */}
      {displayResults?.map((result, idx) => (
        <Card key={idx}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-lg">Keyword:</span>
              <Badge variant="secondary" className="text-lg font-normal">
                {result.keyword}
              </Badge>
            </CardTitle>
            <CardDescription>
              {result.aiOverview.blocks.length} citation blocks found
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {result.aiOverview.blocks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No AI Overview content found for this keyword.
              </p>
            ) : (
              result.domainAnalysis.map((domainResult) => (
                <div key={domainResult.domain} className="space-y-4">
                  <h4 className="font-semibold flex items-center gap-2">
                    Analysis for: {domainResult.domain}
                    <div className="flex gap-1">
                      {domainResult.summary.blocksWithCitation > 0 && (
                        <Badge variant="default" className="text-xs">
                          {domainResult.summary.blocksWithCitation} citations
                        </Badge>
                      )}
                      {domainResult.summary.blocksWithMention > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {domainResult.summary.blocksWithMention} mentions
                        </Badge>
                      )}
                    </div>
                  </h4>

                  <div className="space-y-3">
                    {domainResult.blocks.map((block) => (
                      <CitationBlockDisplay
                        key={block.blockIndex}
                        block={block}
                        targetDomain={domainResult.domain}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ))}

      {/* Stored Results (when no fresh results) */}
      {!displayResults && hasStoredResults && (
        <>
          {storedResults.map((result) => (
            <Card key={result._id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-lg">Keyword:</span>
                  <Badge variant="secondary" className="text-lg font-normal">
                    {result.keyword}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {result.blocks.length} citation blocks •{" "}
                  {new Date(result.fetchedAt).toLocaleString()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {result.blocks.map((block) => (
                    <div
                      key={block._id}
                      className="rounded-lg border p-4 space-y-2"
                    >
                      <p className="text-sm">{block.text}</p>
                      {block.citations.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {block.citations.map((citation) => (
                            <a
                              key={citation._id}
                              href={citation.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                            >
                              {citation.domain}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  );
}

// Component to display a single citation block with highlighting
function CitationBlockDisplay({
  block,
  targetDomain,
}: {
  block: {
    blockIndex: number;
    text: string;
    mentions: { term: string; startOffset: number; endOffset: number }[];
    citations: { position: number; domain: string; url: string; title?: string }[];
    hasMention: boolean;
    hasCitation: boolean;
    gapType: "A" | "B" | "C" | null;
  };
  targetDomain: string;
}) {
  // Highlight mentions in text
  const highlightedText = () => {
    if (block.mentions.length === 0) return block.text;

    const parts: { text: string; isHighlight: boolean }[] = [];
    let lastIndex = 0;

    // Sort mentions by offset
    const sortedMentions = [...block.mentions].sort(
      (a, b) => a.startOffset - b.startOffset
    );

    for (const mention of sortedMentions) {
      if (mention.startOffset > lastIndex) {
        parts.push({
          text: block.text.slice(lastIndex, mention.startOffset),
          isHighlight: false,
        });
      }
      parts.push({
        text: block.text.slice(mention.startOffset, mention.endOffset),
        isHighlight: true,
      });
      lastIndex = mention.endOffset;
    }

    if (lastIndex < block.text.length) {
      parts.push({ text: block.text.slice(lastIndex), isHighlight: false });
    }

    return parts;
  };

  const textParts = highlightedText();

  return (
    <div
      className={cn(
        "rounded-lg border p-4 space-y-3",
        block.gapType === "A" && "border-red-200 bg-red-50",
        block.gapType === "B" && "border-yellow-200 bg-yellow-50",
        block.gapType === "C" && "border-blue-200 bg-blue-50",
        block.gapType === null && "border-green-200 bg-green-50"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            Block {block.blockIndex + 1}
          </Badge>
          {block.gapType && (
            <Badge
              variant={
                block.gapType === "A"
                  ? "destructive"
                  : block.gapType === "B"
                    ? "default"
                    : "secondary"
              }
              className="text-xs"
            >
              Gap {block.gapType}
            </Badge>
          )}
          {block.gapType === null && (
            <Badge variant="default" className="bg-green-600 text-xs">
              <CheckCircle className="mr-1 h-3 w-3" />
              Visible
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {block.hasMention ? (
            <span className="text-green-600">Mentioned</span>
          ) : (
            <span className="text-red-500">Not mentioned</span>
          )}
          •
          {block.hasCitation ? (
            <span className="text-green-600">Cited</span>
          ) : (
            <span className="text-red-500">Not cited</span>
          )}
        </div>
      </div>

      <p className="text-sm leading-relaxed">
        {typeof textParts === "string"
          ? textParts
          : textParts.map((part, i) =>
              part.isHighlight ? (
                <mark key={i} className="bg-yellow-300 px-0.5 rounded">
                  {part.text}
                </mark>
              ) : (
                <span key={i}>{part.text}</span>
              )
            )}
      </p>

      {block.citations.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-2 border-t">
          <span className="text-xs text-muted-foreground">Sources:</span>
          {block.citations.map((citation, i) => (
            <a
              key={i}
              href={citation.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs",
                citation.domain.includes(targetDomain.replace(/^www\./, ""))
                  ? "bg-green-100 text-green-700"
                  : "bg-gray-100 text-gray-700"
              )}
            >
              {citation.domain}
              <ExternalLink className="h-3 w-3" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
