"use client";

import { AttackHost, AttackPlayer } from "./stages/attack";
import { Dashboard } from "./stages/dashboard";
import { JudgeHost, JudgePlayer } from "./stages/judge";
import { LabHost, LabPlayer } from "./stages/lab";
import { LobbyHost, LobbyPlayer } from "./stages/lobby";
import type { LabVersionId } from "@/lib/content";
import type { StageProps } from "./ui";

export function StageView(props: StageProps & { as: "host" | "player" }) {
  const host = props.as === "host";
  switch (props.state.stage) {
    case "lobby":
      return host ? <LobbyHost {...props} /> : <LobbyPlayer {...props} />;
    case "lab-v1":
    case "lab-v2":
    case "lab-v3": {
      const version = props.state.stage.slice(4) as LabVersionId;
      return host ? <LabHost key={version} version={version} {...props} /> : <LabPlayer key={version} version={version} {...props} />;
    }
    case "judge":
      return host ? <JudgeHost {...props} /> : <JudgePlayer {...props} />;
    case "attack":
      return host ? <AttackHost {...props} /> : <AttackPlayer {...props} />;
    case "dashboard":
      return <Dashboard {...props} />;
    default:
      return null;
  }
}
