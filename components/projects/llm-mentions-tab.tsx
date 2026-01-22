"use client";

import { useState, useMemo } from "react";
import { useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Play,
  Loader2,
  AlertCircle,
  TrendingUp,
  Globe,
  FileText,
  Search,
  BarChart3,
} from "lucide-react";
import { toast } from "sonner";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  Legend,
} from "recharts";

interface LlmMentionsTabProps {
  projectId: Id<"projects">;
}

interface LlmMentionsResult {
  target: string;
  targetType: "domain" | "keyword";
  topDomains: {
    items: { domain: string; mentionCount: number; citationCount: number; competition: number }[];
    error?: string;
  };
  topPages: {
    items: { url: string; domain: string; keyword: string; position: number; searchVolume: number }[];
    error?: string;
  };
  searchMentions: {
    items: { keyword: string; searchVolume: number; competition: number; cpc: number }[];
    error?: string;
  };
}

const CHART_COLORS = [
  "#3b82f6", // blue
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ef4444", // red
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#84cc16", // lime
];

export function LlmMentionsTab({ projectId }: LlmMentionsTabProps) {
  const { user } = useUser();
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<LlmMentionsResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const project = useQuery(api.projects.getWithDetails, { id: projectId });
  const settings = useQuery(
    api.appSettings.get,
    user?.id ? { userId: user.id } : "skip"
  );

  // Aggregate data for overview chart
  const aggregatedData = useMemo(() => {
    if (!results) return null;

    const domainStats: { [key: string]: { mentions: number; citations: number } } = {};

    results.forEach((result) => {
      result.topDomains.items.forEach((item) => {
        if (!domainStats[item.domain]) {
          domainStats[item.domain] = { mentions: 0, citations: 0 };
        }
        domainStats[item.domain].mentions += item.mentionCount;
        domainStats[item.domain].citations += item.citationCount;
      });
    });

    return Object.entries(domainStats)
      .map(([domain, stats]) => ({
        domain: domain.length > 20 ? domain.substring(0, 20) + "..." : domain,
        fullDomain: domain,
        mentions: stats.mentions,
        citations: stats.citations,
      }))
      .sort((a, b) => (b.mentions + b.citations) - (a.mentions + a.citations))
      .slice(0, 8);
  }, [results]);

  const fetchLlmMentions = async () => {
    if (!project) return;

    const targets: { target: string; targetType: "domain" | "keyword" }[] = [];

    // Add target domains
    for (const domain of project.targetDomains) {
      targets.push({ target: domain.domain, targetType: "domain" });
    }

    // Add keywords
    for (const keyword of project.keywords) {
      targets.push({ target: keyword.keyword, targetType: "keyword" });
    }

    if (targets.length === 0) {
      toast.error("Add keywords or target domains first");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/llm-mentions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targets,
          environment: settings?.dataForSeoEnv || "sandbox",
          llmMentionsEnabled: settings?.llmMentionsEnabled ?? true,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to fetch LLM Mentions");
      }

      const data = await response.json();
      setResults(data.results);
      toast.success("LLM Mentions data loaded");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                LLM Mentions Data
              </CardTitle>
              <CardDescription>
                AI visibility metrics, top domains, and competitive analysis
              </CardDescription>
            </div>
            <Button onClick={fetchLlmMentions} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  Fetch LLM Mentions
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

          {!results && !isLoading && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <TrendingUp className="h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No LLM Mentions data yet</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Click &quot;Fetch LLM Mentions&quot; to get AI visibility data for your
                keywords and target domains.
              </p>
            </div>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-4 text-sm text-muted-foreground">
                Fetching LLM Mentions data from DataForSEO...
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Aggregated Overview Chart */}
      {aggregatedData && aggregatedData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              AI Visibility Overview
            </CardTitle>
            <CardDescription>
              Mentions and citations across all analyzed targets
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={aggregatedData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" className="text-xs" />
                  <YAxis
                    type="category"
                    dataKey="domain"
                    width={150}
                    className="text-xs"
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--background))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                    labelStyle={{ fontWeight: "bold" }}
                  />
                  <Legend />
                  <Bar dataKey="mentions" name="Mentions" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="citations" name="Citations" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {results?.map((result, idx) => (
        <Card key={idx}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {result.targetType === "domain" ? (
                <Globe className="h-5 w-5" />
              ) : (
                <Search className="h-5 w-5" />
              )}
              <Badge variant={result.targetType === "domain" ? "default" : "secondary"}>
                {result.targetType}
              </Badge>
              {result.target}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Top Domains Chart */}
            {result.topDomains.items.length > 0 && (
              <div>
                <h4 className="mb-3 font-semibold flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Top Competing Domains
                </h4>

                {/* Domain Chart */}
                <div className="h-[200px] w-full mb-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.topDomains.items.slice(0, 6).map((item) => ({
                        domain: item.domain.length > 15 ? item.domain.substring(0, 15) + "..." : item.domain,
                        mentions: item.mentionCount,
                        citations: item.citationCount,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="domain" className="text-xs" tick={{ fontSize: 10 }} />
                      <YAxis className="text-xs" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--background))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                      />
                      <Bar dataKey="mentions" name="Mentions" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                        {result.topDomains.items.slice(0, 6).map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Domain</TableHead>
                      <TableHead className="text-right">Mentions</TableHead>
                      <TableHead className="text-right">Citations</TableHead>
                      <TableHead className="text-right">Competition</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.topDomains.items.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                            />
                            {item.domain}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{item.mentionCount}</TableCell>
                        <TableCell className="text-right">{item.citationCount}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline">
                            {(item.competition * 100).toFixed(0)}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Top Pages */}
            {result.topPages.items.length > 0 && (
              <div>
                <h4 className="mb-3 font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Top Ranking Pages
                </h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>URL</TableHead>
                      <TableHead>Keyword</TableHead>
                      <TableHead className="text-right">Position</TableHead>
                      <TableHead className="text-right">Search Volume</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.topPages.items.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell className="max-w-[200px] truncate font-medium">
                          {item.url || item.domain}
                        </TableCell>
                        <TableCell>{item.keyword || "-"}</TableCell>
                        <TableCell className="text-right">
                          {item.position > 0 && (
                            <Badge variant={item.position <= 3 ? "default" : "outline"}>
                              #{item.position}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.searchVolume.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Related Keywords */}
            {result.searchMentions.items.length > 0 && (
              <div>
                <h4 className="mb-3 font-semibold flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  Related Keywords
                </h4>
                <div className="flex flex-wrap gap-2">
                  {result.searchMentions.items.map((item, i) => (
                    <Badge
                      key={i}
                      variant="secondary"
                      className="flex items-center gap-1"
                    >
                      {item.keyword}
                      <span className="text-xs text-muted-foreground">
                        ({item.searchVolume.toLocaleString()})
                      </span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Show message if no data */}
            {result.topDomains.items.length === 0 &&
              result.topPages.items.length === 0 &&
              result.searchMentions.items.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No data available for this target. This may be due to sandbox
                  limitations or the target not having enough search data.
                </p>
              )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
