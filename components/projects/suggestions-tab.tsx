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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Lightbulb,
  Copy,
  Check,
  AlertTriangle,
  Target,
  FileText,
  Sparkles,
  Code,
  HelpCircle,
  List,
} from "lucide-react";
import { toast } from "sonner";

interface SuggestionsTabProps {
  projectId: Id<"projects">;
}

interface GapAnalysis {
  keyword: string;
  domain: string;
  gapType: "A" | "B" | "C";
  blockText: string;
  citations: { domain: string; url: string }[];
}

interface StructuredSuggestion {
  focusPage: string;
  targetKeywords: string[];
  missingTopics: { topic: string; reason: string; priority: "high" | "medium" | "low" }[];
  suggestedHeadings: { heading: string; description: string; targetKeyword: string }[];
  faqSuggestions: { question: string; answerOutline: string; targetKeyword: string }[];
  structuredDataSuggestions: { type: string; description: string; example: object }[];
  quickWins: string[];
}

export function SuggestionsTab({ projectId }: SuggestionsTabProps) {
  const { user } = useUser();
  const [selectedPage, setSelectedPage] = useState<string>("");
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);

  const project = useQuery(api.projects.getWithDetails, { id: projectId });
  const analysisResults = useQuery(api.analysis.getProjectResults, {
    projectId,
  });

  // Extract gap analysis data from results
  const gapAnalysis = useMemo<GapAnalysis[]>(() => {
    if (!analysisResults) return [];

    const gaps: GapAnalysis[] = [];

    for (const result of analysisResults) {
      for (const block of result.blocks) {
        for (const gapSegment of block.gapSegments) {
          if (gapSegment.gapType && ["A", "B", "C"].includes(gapSegment.gapType)) {
            const targetDomain = project?.targetDomains.find(
              (d) => d._id === gapSegment.targetDomainId
            );
            gaps.push({
              keyword: result.keyword,
              domain: targetDomain?.domain || "Unknown",
              gapType: gapSegment.gapType as "A" | "B" | "C",
              blockText: block.text,
              citations: block.citations.map((c) => ({
                domain: c.domain,
                url: c.url,
              })),
            });
          }
        }
      }
    }

    return gaps;
  }, [analysisResults, project]);

  // Group gaps by type
  const gapsByType = useMemo(() => {
    return {
      A: gapAnalysis.filter((g) => g.gapType === "A"),
      B: gapAnalysis.filter((g) => g.gapType === "B"),
      C: gapAnalysis.filter((g) => g.gapType === "C"),
    };
  }, [gapAnalysis]);

  // Generate structured suggestions JSON
  const generateStructuredSuggestions = (): StructuredSuggestion => {
    const selectedPageData = project?.pages.find((p) => p._id === selectedPage);
    const pageUrl = selectedPageData?.url || "[Your focus page URL]";
    const keywords = project?.keywords.map((k) => k.keyword) || [];

    // Extract topics from gap blocks
    const missingTopics: { topic: string; reason: string; priority: "high" | "medium" | "low" }[] = gapsByType.A.slice(0, 5).map((gap) => ({
      topic: gap.keyword,
      reason: `No visibility for this keyword - add comprehensive content covering "${gap.keyword}"`,
      priority: "high" as const,
    }));

    // Add medium priority topics from Type B gaps
    gapsByType.B.slice(0, 3).forEach((gap) => {
      missingTopics.push({
        topic: `Authority content for "${gap.keyword}"`,
        reason: "Mentioned but not cited - strengthen content to become a primary source",
        priority: "medium",
      });
    });

    // Generate heading suggestions based on keywords
    const suggestedHeadings = keywords.slice(0, 5).map((keyword) => ({
      heading: `What is ${keyword}?`,
      description: `Comprehensive overview answering the primary search intent for "${keyword}"`,
      targetKeyword: keyword,
    }));

    // Add "How to" style headings
    keywords.slice(0, 3).forEach((keyword) => {
      suggestedHeadings.push({
        heading: `How to ${keyword.toLowerCase()}`,
        description: `Step-by-step guide or explanation for "${keyword}"`,
        targetKeyword: keyword,
      });
    });

    // Generate FAQ suggestions
    const faqSuggestions = keywords.slice(0, 5).map((keyword) => ({
      question: `What is the best way to ${keyword.toLowerCase()}?`,
      answerOutline: `1. Define the concept\n2. List key factors\n3. Provide actionable steps\n4. Include examples`,
      targetKeyword: keyword,
    }));

    // Add more FAQ variations
    keywords.slice(0, 3).forEach((keyword) => {
      faqSuggestions.push({
        question: `Why is ${keyword.toLowerCase()} important?`,
        answerOutline: `1. Explain relevance\n2. List benefits\n3. Cite statistics or studies\n4. Connect to user goals`,
        targetKeyword: keyword,
      });
    });

    // Structured data suggestions
    const structuredDataSuggestions = [
      {
        type: "FAQPage",
        description: "Add FAQ schema to improve visibility in AI overviews and featured snippets",
        example: {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": [
            {
              "@type": "Question",
              "name": "Sample question about your topic",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Comprehensive answer to the question"
              }
            }
          ]
        },
      },
      {
        type: "HowTo",
        description: "Add HowTo schema for instructional content to improve AI citation chances",
        example: {
          "@context": "https://schema.org",
          "@type": "HowTo",
          "name": "How to [achieve goal]",
          "step": [
            {
              "@type": "HowToStep",
              "name": "Step 1",
              "text": "Description of step 1"
            }
          ]
        },
      },
      {
        type: "Article",
        description: "Add Article schema to establish content authority and improve AI understanding",
        example: {
          "@context": "https://schema.org",
          "@type": "Article",
          "headline": "Your article title",
          "author": { "@type": "Organization", "name": "Your brand" },
          "datePublished": "2024-01-01",
          "dateModified": "2024-01-15"
        },
      },
    ];

    // Quick wins based on gaps
    const quickWins: string[] = [];
    if (gapsByType.A.length > 0) {
      quickWins.push(`Add a dedicated section covering "${gapsByType.A[0]?.keyword}" with at least 300 words`);
    }
    if (gapsByType.B.length > 0) {
      quickWins.push(`Add authoritative statistics and citations to strengthen content about "${gapsByType.B[0]?.keyword}"`);
    }
    quickWins.push("Add FAQ section with schema markup for top 5 questions");
    quickWins.push("Include a clear definition/explanation in the first paragraph");
    quickWins.push("Add internal links to related authoritative content on your site");

    return {
      focusPage: pageUrl,
      targetKeywords: keywords,
      missingTopics,
      suggestedHeadings,
      faqSuggestions,
      structuredDataSuggestions,
      quickWins,
    };
  };

  // Generate optimization prompt
  const generatePrompt = (type: "content" | "citation" | "full" | "json"): string => {
    const selectedPageData = project?.pages.find((p) => p._id === selectedPage);
    const pageUrl = selectedPageData?.url || "[Your focus page URL]";
    const targetDomains = project?.targetDomains.map((d) => d.domain) || [];
    const keywords = project?.keywords.map((k) => k.keyword) || [];

    const gapASummary = gapsByType.A.slice(0, 5)
      .map((g) => `- Keyword: "${g.keyword}" - No visibility for ${g.domain}`)
      .join("\n");

    const gapBSummary = gapsByType.B.slice(0, 5)
      .map(
        (g) =>
          `- Keyword: "${g.keyword}" - ${g.domain} mentioned but not cited`
      )
      .join("\n");

    const gapCSummary = gapsByType.C.slice(0, 5)
      .map(
        (g) =>
          `- Keyword: "${g.keyword}" - ${g.domain} cited but not mentioned in text`
      )
      .join("\n");

    const competitorCitations = gapAnalysis
      .flatMap((g) => g.citations)
      .filter((c) => !targetDomains.some((d) => c.domain.includes(d)))
      .slice(0, 10)
      .map((c) => `- ${c.domain}: ${c.url}`)
      .join("\n");

    if (type === "json") {
      return JSON.stringify(generateStructuredSuggestions(), null, 2);
    }

    if (type === "content") {
      return `# Content Optimization Request

## Context
I want to optimize my page (${pageUrl}) to improve visibility in AI-generated search results (AI Overviews, LLM citations).

## Target Keywords
${keywords.map((k) => `- ${k}`).join("\n")}

## Current Visibility Gaps

### Type A - No Visibility (not mentioned, not cited)
${gapASummary || "No Type A gaps found"}

### Type B - Mentioned but Not Cited
${gapBSummary || "No Type B gaps found"}

## Competitor Sources Being Cited
${competitorCitations || "No competitor citations found"}

## Request
Please analyze my current page content and suggest specific improvements to:
1. Add relevant content that addresses the keywords where I have no visibility
2. Strengthen existing mentions to earn citations
3. Match the topical depth and structure of competitor pages being cited

Focus on creating authoritative, comprehensive content that LLMs would consider citation-worthy.`;
    }

    if (type === "citation") {
      return `# Citation Optimization Request

## Context
I want my page (${pageUrl}) to be more frequently cited by AI systems when users search for related topics.

## Target Keywords
${keywords.map((k) => `- ${k}`).join("\n")}

## Current Citation Gaps

### Type C - Cited but Not Mentioned
${gapCSummary || "No Type C gaps found"}

This means AI systems link to my content but don't discuss my brand/domain in the response text.

## Currently Cited Competitors
${competitorCitations || "No competitor citations found"}

## Request
Please suggest:
1. How to make my brand more prominently associated with the topic
2. Content improvements to become a primary source (not just a reference link)
3. Ways to position my content as the authoritative voice on these topics

The goal is to be both mentioned AND cited in AI responses.`;
    }

    // Full optimization prompt
    return `# AI Visibility Optimization Report

## Project Overview
- Focus Page: ${pageUrl}
- Target Domains: ${targetDomains.join(", ")}
- Target Keywords: ${keywords.join(", ")}

## Gap Analysis Summary

### Type A Gaps (No Visibility) - ${gapsByType.A.length} found
These keywords show no mention and no citation for your domain.
${gapASummary || "None found"}

### Type B Gaps (Mentioned, Not Cited) - ${gapsByType.B.length} found
Your brand is mentioned in the AI response, but you're not in the source citations.
${gapBSummary || "None found"}

### Type C Gaps (Cited, Not Mentioned) - ${gapsByType.C.length} found
You appear in citations but aren't mentioned in the response text.
${gapCSummary || "None found"}

## Competitor Citation Analysis
Pages currently being cited by AI systems for your target keywords:
${competitorCitations || "No competitor citations found"}

## Optimization Recommendations

Based on this analysis, please provide:

1. **Content Gap Analysis**: What topics/subtopics are competitors covering that I'm missing?

2. **Content Structure Suggestions**: How should I restructure my page to match what AI systems prefer to cite?

3. **Authority Building**: What elements would make my content more authoritative and citation-worthy?

4. **Brand Mention Strategy**: How can I ensure my brand/domain gets mentioned in AI responses (not just cited)?

5. **Quick Wins**: What are 3-5 specific, actionable changes I can make immediately?

Please be specific and actionable in your recommendations.`;
  };

  const copyToClipboard = async (text: string, promptType: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(promptType);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedPrompt(null), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const hasAnalysisData = analysisResults && analysisResults.length > 0;
  const structuredSuggestions = generateStructuredSuggestions();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5" />
            Optimization Suggestions
          </CardTitle>
          <CardDescription>
            Generate AI-ready prompts and structured suggestions based on your visibility gap analysis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!hasAnalysisData ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertTriangle className="h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No analysis data yet</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Run an analysis first to generate optimization suggestions based
                on your visibility gaps.
              </p>
            </div>
          ) : (
            <>
              {/* Gap Summary */}
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-lg border bg-red-50 p-4 dark:bg-red-950">
                  <div className="flex items-center gap-2">
                    <Badge variant="destructive">Type A</Badge>
                    <span className="text-2xl font-bold">
                      {gapsByType.A.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    No visibility gaps
                  </p>
                </div>
                <div className="rounded-lg border bg-yellow-50 p-4 dark:bg-yellow-950">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-yellow-500">Type B</Badge>
                    <span className="text-2xl font-bold">
                      {gapsByType.B.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Mentioned, not cited
                  </p>
                </div>
                <div className="rounded-lg border bg-blue-50 p-4 dark:bg-blue-950">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-500">Type C</Badge>
                    <span className="text-2xl font-bold">
                      {gapsByType.C.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Cited, not mentioned
                  </p>
                </div>
              </div>

              {/* Page Selector */}
              {project?.pages && project.pages.length > 0 && (
                <div className="flex items-center gap-4">
                  <Target className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Select focus page:</span>
                  <Select value={selectedPage} onValueChange={setSelectedPage}>
                    <SelectTrigger className="w-[400px]">
                      <SelectValue placeholder="Choose a focus page for optimization" />
                    </SelectTrigger>
                    <SelectContent>
                      {project.pages.map((page) => (
                        <SelectItem key={page._id} value={page._id}>
                          {page.url}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Suggestions Content */}
      {hasAnalysisData && (
        <Tabs defaultValue="prompts" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="prompts" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              LLM Prompts
            </TabsTrigger>
            <TabsTrigger value="structured" className="flex items-center gap-2">
              <Code className="h-4 w-4" />
              Structured JSON
            </TabsTrigger>
            <TabsTrigger value="quick" className="flex items-center gap-2">
              <List className="h-4 w-4" />
              Quick Actions
            </TabsTrigger>
          </TabsList>

          {/* LLM Prompts Tab */}
          <TabsContent value="prompts" className="space-y-6">
            {/* Content Optimization Prompt */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="h-5 w-5" />
                  Content Optimization Prompt
                </CardTitle>
                <CardDescription>
                  Use this prompt with ChatGPT, Claude, or other AI assistants
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  readOnly
                  value={generatePrompt("content")}
                  className="min-h-[200px] font-mono text-sm"
                />
                <Button
                  onClick={() => copyToClipboard(generatePrompt("content"), "content")}
                  variant="outline"
                  className="w-full"
                >
                  {copiedPrompt === "content" ? (
                    <><Check className="mr-2 h-4 w-4" />Copied!</>
                  ) : (
                    <><Copy className="mr-2 h-4 w-4" />Copy Content Prompt</>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Citation Optimization Prompt */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Target className="h-5 w-5" />
                  Citation Optimization Prompt
                </CardTitle>
                <CardDescription>
                  Focus on improving your citation rate in AI responses
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  readOnly
                  value={generatePrompt("citation")}
                  className="min-h-[200px] font-mono text-sm"
                />
                <Button
                  onClick={() => copyToClipboard(generatePrompt("citation"), "citation")}
                  variant="outline"
                  className="w-full"
                >
                  {copiedPrompt === "citation" ? (
                    <><Check className="mr-2 h-4 w-4" />Copied!</>
                  ) : (
                    <><Copy className="mr-2 h-4 w-4" />Copy Citation Prompt</>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Full Optimization Report */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="h-5 w-5" />
                  Full Optimization Report Prompt
                </CardTitle>
                <CardDescription>
                  Comprehensive analysis covering all visibility aspects
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  readOnly
                  value={generatePrompt("full")}
                  className="min-h-[300px] font-mono text-sm"
                />
                <Button
                  onClick={() => copyToClipboard(generatePrompt("full"), "full")}
                  variant="outline"
                  className="w-full"
                >
                  {copiedPrompt === "full" ? (
                    <><Check className="mr-2 h-4 w-4" />Copied!</>
                  ) : (
                    <><Copy className="mr-2 h-4 w-4" />Copy Full Report Prompt</>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Structured JSON Tab */}
          <TabsContent value="structured" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Code className="h-5 w-5" />
                  Structured Optimization Suggestions
                </CardTitle>
                <CardDescription>
                  Machine-readable JSON with topics, headings, FAQs, and structured data suggestions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  readOnly
                  value={generatePrompt("json")}
                  className="min-h-[400px] font-mono text-sm"
                />
                <Button
                  onClick={() => copyToClipboard(generatePrompt("json"), "json")}
                  variant="outline"
                  className="w-full"
                >
                  {copiedPrompt === "json" ? (
                    <><Check className="mr-2 h-4 w-4" />Copied!</>
                  ) : (
                    <><Copy className="mr-2 h-4 w-4" />Copy JSON</>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Structured Data Examples */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Code className="h-5 w-5" />
                  Schema.org Structured Data Examples
                </CardTitle>
                <CardDescription>
                  Copy these schema templates to improve AI visibility
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {structuredSuggestions.structuredDataSuggestions.map((schema, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <Badge variant="outline">{schema.type}</Badge>
                        <p className="mt-1 text-sm text-muted-foreground">{schema.description}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyToClipboard(JSON.stringify(schema.example, null, 2), `schema-${idx}`)}
                      >
                        {copiedPrompt === `schema-${idx}` ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    <pre className="rounded-md bg-muted p-3 text-xs overflow-x-auto">
                      {JSON.stringify(schema.example, null, 2)}
                    </pre>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Quick Actions Tab */}
          <TabsContent value="quick" className="space-y-6">
            {/* Quick Wins */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="h-5 w-5" />
                  Quick Wins
                </CardTitle>
                <CardDescription>
                  Immediate actions to improve your AI visibility
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {structuredSuggestions.quickWins.map((win, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <Badge variant="outline" className="mt-0.5">{idx + 1}</Badge>
                      <span className="text-sm">{win}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Suggested Headings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <List className="h-5 w-5" />
                  Suggested Headings
                </CardTitle>
                <CardDescription>
                  Add these sections to your page to improve coverage
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {structuredSuggestions.suggestedHeadings.slice(0, 6).map((heading, idx) => (
                    <div key={idx} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold">{heading.heading}</h4>
                        <Badge variant="secondary">{heading.targetKeyword}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{heading.description}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* FAQ Suggestions */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <HelpCircle className="h-5 w-5" />
                  FAQ Suggestions
                </CardTitle>
                <CardDescription>
                  Add these questions to your FAQ section
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {structuredSuggestions.faqSuggestions.slice(0, 5).map((faq, idx) => (
                    <div key={idx} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold">{faq.question}</h4>
                        <Badge variant="secondary">{faq.targetKeyword}</Badge>
                      </div>
                      <div className="mt-2">
                        <p className="text-xs font-medium text-muted-foreground">Answer outline:</p>
                        <pre className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                          {faq.answerOutline}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
