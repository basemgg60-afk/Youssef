export type Pose = "idle" | "wave" | "load" | "done";

export function assist(pose: Pose, tip?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("jahez-assist", { detail: { pose, tip } }));
}
