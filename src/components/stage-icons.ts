import { Activity, BookOpen, DoorOpen, FlaskConical, Scale, ShieldAlert, ShieldCheck } from "lucide-react";
import type { StageId } from "@/lib/content";

export const STAGE_ICON: Record<StageId, typeof Activity> = {
  lobby: DoorOpen,
  "lab-v1": FlaskConical,
  "lab-v2": BookOpen,
  "lab-v3": ShieldCheck,
  judge: Scale,
  attack: ShieldAlert,
  dashboard: Activity,
};
