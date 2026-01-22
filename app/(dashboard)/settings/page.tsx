"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useState } from "react";
import { AlertTriangle, FlaskConical, Rocket } from "lucide-react";

export default function SettingsPage() {
  const { user } = useUser();
  const settings = useQuery(
    api.appSettings.get,
    user?.id ? { userId: user.id } : "skip"
  );
  const setEnvironment = useMutation(api.appSettings.setEnvironment);
  const toggleLlmMentions = useMutation(api.appSettings.toggleLlmMentions);

  const [showLiveWarning, setShowLiveWarning] = useState(false);
  const [showLlmWarning, setShowLlmWarning] = useState(false);
  const [pendingLiveSwitch, setPendingLiveSwitch] = useState(false);

  if (!user) {
    return <div>Loading...</div>;
  }

  const isLive = settings?.dataForSeoEnv === "live";
  const llmMentionsEnabled = settings?.llmMentionsEnabled ?? true;

  const handleEnvironmentToggle = async (checked: boolean) => {
    if (checked) {
      // Switching to Live - show warning
      setShowLiveWarning(true);
    } else {
      // Switching to Sandbox - no warning needed
      try {
        await setEnvironment({ userId: user.id, environment: "sandbox" });
        toast.success("Switched to Sandbox mode");
      } catch (error) {
        toast.error("Failed to switch environment");
        console.error(error);
      }
    }
  };

  const confirmLiveSwitch = async () => {
    try {
      await setEnvironment({ userId: user.id, environment: "live" });
      toast.success("Switched to Live mode");
      setShowLiveWarning(false);
    } catch (error) {
      toast.error("Failed to switch environment");
      console.error(error);
    }
  };

  const handleLlmMentionsToggle = async (checked: boolean) => {
    if (checked && isLive) {
      // Enabling in Live mode - show warning about costs
      setShowLlmWarning(true);
    } else {
      try {
        await toggleLlmMentions({ userId: user.id, enabled: checked });
        toast.success(
          checked ? "LLM Mentions enabled" : "LLM Mentions disabled"
        );
      } catch (error) {
        toast.error("Failed to update setting");
        console.error(error);
      }
    }
  };

  const confirmLlmMentions = async () => {
    try {
      await toggleLlmMentions({ userId: user.id, enabled: true });
      toast.success("LLM Mentions enabled");
      setShowLlmWarning(false);
    } catch (error) {
      toast.error("Failed to enable LLM Mentions");
      console.error(error);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Configure your DataForSEO environment and API settings
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            DataForSEO Environment
            <Badge variant={isLive ? "destructive" : "secondary"}>
              {isLive ? (
                <>
                  <Rocket className="mr-1 h-3 w-3" />
                  Live
                </>
              ) : (
                <>
                  <FlaskConical className="mr-1 h-3 w-3" />
                  Sandbox
                </>
              )}
            </Badge>
          </CardTitle>
          <CardDescription>
            Switch between sandbox (free testing) and live (production) mode
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="environment">Live Mode</Label>
              <p className="text-sm text-muted-foreground">
                Enable live API calls with real data and costs
              </p>
            </div>
            <Switch
              id="environment"
              checked={isLive}
              onCheckedChange={handleEnvironmentToggle}
            />
          </div>

          <div className="border-t pt-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label
                  htmlFor="llm-mentions"
                  className={!isLive ? "text-muted-foreground" : ""}
                >
                  LLM Mentions API
                </Label>
                <p className="text-sm text-muted-foreground">
                  {isLive
                    ? "Enable LLM Mentions API calls (additional costs apply)"
                    : "Always enabled in Sandbox mode (no costs)"}
                </p>
              </div>
              <Switch
                id="llm-mentions"
                checked={isLive ? llmMentionsEnabled : true}
                onCheckedChange={handleLlmMentionsToggle}
                disabled={!isLive}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>API Information</CardTitle>
          <CardDescription>
            Current DataForSEO configuration details
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">API Endpoint:</dt>
              <dd className="font-mono">
                {isLive
                  ? "api.dataforseo.com"
                  : "sandbox.dataforseo.com"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Environment:</dt>
              <dd>{isLive ? "Production" : "Testing"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">LLM Mentions:</dt>
              <dd>{llmMentionsEnabled || !isLive ? "Enabled" : "Disabled"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Live Mode Warning Dialog */}
      <Dialog open={showLiveWarning} onOpenChange={setShowLiveWarning}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Switch to Live Mode?
            </DialogTitle>
            <DialogDescription className="space-y-2 pt-2">
              <p>
                You are about to switch to <strong>Live mode</strong>. This
                means:
              </p>
              <ul className="list-inside list-disc space-y-1 text-sm">
                <li>All API calls will use real DataForSEO credits</li>
                <li>You will be charged for each API request</li>
                <li>Data returned will be real production data</li>
              </ul>
              <p className="pt-2">
                Make sure you have sufficient credits in your DataForSEO
                account.
              </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowLiveWarning(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmLiveSwitch}>
              Switch to Live
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* LLM Mentions Warning Dialog */}
      <Dialog open={showLlmWarning} onOpenChange={setShowLlmWarning}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Enable LLM Mentions?
            </DialogTitle>
            <DialogDescription className="space-y-2 pt-2">
              <p>
                You are about to enable <strong>LLM Mentions API</strong> in
                Live mode. Please note:
              </p>
              <ul className="list-inside list-disc space-y-1 text-sm">
                <li>
                  LLM Mentions requires a{" "}
                  <strong>$100 monthly commitment</strong> with DataForSEO
                </li>
                <li>Each API call will incur additional costs</li>
                <li>
                  This provides access to AI visibility metrics and top
                  domains/pages data
                </li>
              </ul>
              <p className="pt-2">
                Make sure you have the LLM Mentions API enabled in your
                DataForSEO account.
              </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLlmWarning(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmLlmMentions}>
              Enable LLM Mentions
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
