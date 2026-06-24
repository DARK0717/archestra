"use client";

import type {
  archestraApiTypes,
  ResourceVisibilityScope,
} from "@archestra/shared";
import { Globe, Lock, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { EnvironmentSelector } from "@/components/environment-selector";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { PermissionButton } from "@/components/ui/permission-button";
import { Textarea } from "@/components/ui/textarea";
import {
  type VisibilityOption,
  VisibilitySelector,
} from "@/components/visibility-selector";
import { useUpdateApp } from "@/lib/app.query";
import { useHasPermissions } from "@/lib/auth/auth.query";
import { useAssignableTeams } from "@/lib/teams/team.query";

type App = archestraApiTypes.GetAppResponses["200"];

export function AppSettingsForm({ app }: { app: App }) {
  const updateApp = useUpdateApp();
  const [scope, setScope] = useState<ResourceVisibilityScope>(app.scope);
  const [environmentId, setEnvironmentId] = useState<string | null>(
    app.environmentId ?? null,
  );
  const [teamIds, setTeamIds] = useState<string[]>(app.teamIds ?? []);
  const form = useForm({
    defaultValues: {
      name: app.name,
      description: app.description ?? "",
    },
  });

  const { data: isAdmin } = useHasPermissions({ app: ["admin"] });
  const { data: isTeamAdmin } = useHasPermissions({ app: ["team-admin"] });
  const { data: canReadTeams } = useHasPermissions({ team: ["read"] });
  const { data: teams } = useAssignableTeams({
    isResourceAdmin: !!isAdmin,
    enabled: !!canReadTeams,
  });
  const canShareWithTeams = (isAdmin ?? false) || (isTeamAdmin ?? false);

  const visibilityOptions = useMemo<
    Array<VisibilityOption<"personal" | "team" | "org">>
  >(
    () => [
      {
        value: "personal",
        label: "Personal",
        description: "Only you can access this app.",
        icon: Lock,
        disabled: app.scope !== "personal" && scope !== "personal",
        disabledReason: "Shared apps cannot be made personal.",
      },
      {
        value: "team",
        label: "Teams",
        description: "Share this app with selected teams.",
        icon: Users,
        disabled: !canShareWithTeams || !canReadTeams || !teams?.length,
        disabledReason: !canReadTeams
          ? "Team sharing is unavailable without team:read permission."
          : !canShareWithTeams
            ? "You need app:team-admin permission to share with teams."
            : "Create a team first to share this app.",
      },
      {
        value: "org",
        label: "Organization",
        description: "Anyone in your organization can access this app.",
        icon: Globe,
        disabled: !isAdmin,
        disabledReason: "Only admins can make apps organization-wide.",
      },
    ],
    [isAdmin, canShareWithTeams, canReadTeams, teams, app.scope, scope],
  );

  const onSubmit = form.handleSubmit(async (values) => {
    await updateApp.mutateAsync({
      appId: app.id,
      body: {
        name: values.name.trim(),
        description: values.description.trim() || null,
        scope,
        environmentId,
        teamIds: scope === "team" ? teamIds : [],
      },
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="settings-name">Name</Label>
        <Input
          id="settings-name"
          {...form.register("name", { required: true, maxLength: 100 })}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="settings-description">Description</Label>
        <Textarea
          id="settings-description"
          {...form.register("description", { maxLength: 500 })}
        />
      </div>

      <VisibilitySelector
        value={scope}
        options={visibilityOptions}
        onValueChange={(value) => {
          setScope(value);
          if (value !== "team") setTeamIds([]);
        }}
      >
        {scope === "team" && (
          <div className="space-y-2">
            <Label>Teams</Label>
            <MultiSelectCombobox
              options={
                teams?.map((t) => ({ label: t.name, value: t.id })) ?? []
              }
              value={teamIds}
              onChange={setTeamIds}
              placeholder="Select teams..."
              emptyMessage="No teams found"
            />
          </div>
        )}
      </VisibilitySelector>

      <EnvironmentSelector
        value={environmentId}
        onChange={setEnvironmentId}
        helpText="The app can only be assigned and call MCP tools in this environment."
      />

      <div>
        <PermissionButton
          type="submit"
          permissions={{ app: ["update"] }}
          disabled={updateApp.isPending}
        >
          {updateApp.isPending ? "Saving…" : "Save"}
        </PermissionButton>
      </div>
    </form>
  );
}
