"use client";

import { Badge } from "@/components/ui/badge";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useUser } from "@clerk/nextjs";
import { FlaskConical, Rocket } from "lucide-react";

export function EnvironmentBadge() {
  const { user } = useUser();
  const settings = useQuery(
    api.appSettings.get,
    user?.id ? { userId: user.id } : "skip"
  );

  const isLive = settings?.dataForSeoEnv === "live";

  return (
    <Badge
      variant={isLive ? "destructive" : "secondary"}
      className="flex items-center gap-1"
    >
      {isLive ? (
        <>
          <Rocket className="h-3 w-3" />
          Live mode
        </>
      ) : (
        <>
          <FlaskConical className="h-3 w-3" />
          Sandbox mode
        </>
      )}
    </Badge>
  );
}
