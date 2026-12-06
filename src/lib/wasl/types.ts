export const KINDS = ["html", "python", "godot"] as const;
export type Kind = (typeof KINDS)[number];
export type Status = "draft" | "published";

export type PublicProfile = {
  userId: string;
  handle: string;
  displayName: string;
  headline: string;
  bio: string;
  location: string;
  statusLine: string;
  focus: string;
  avatarUrl: string;
};

export type ProjectCard = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: Kind;
  featured: boolean;
  year: string;
  roleLabel: string;
};

export type Counts = {
  published: number;
  html: number;
  python: number;
  godot: number;
};

export type HomePayload =
  | { mode: "intro" }
  | {
      mode: "gallery";
      profile: PublicProfile;
      projects: ProjectCard[];
      counts: Counts;
      others: { handle: string; displayName: string }[];
    };

export type HandlePayload = {
  profile: PublicProfile;
  projects: ProjectCard[];
  counts: Counts;
};

export type PublicWork = ProjectCard & {
  body: string;
  source: string;
  embedUrl: string;
  author: string;
  handle: string;
};

export type StudioListItem = ProjectCard & {
  status: Status;
  sortOrder: number;
  snippet: string;
};

export type StudioProject = StudioListItem & {
  body: string;
  source: string;
  embedUrl: string;
};

export type ProfileInput = {
  handle: string;
  displayName: string;
  headline: string;
  bio: string;
  location: string;
  statusLine: string;
  focus: string;
};

export type MyProfile = PublicProfile & { isPrimary: boolean };

export type ProjectInput = {
  id?: string;
  title: string;
  summary: string;
  body: string;
  kind: Kind;
  status: Status;
  featured: boolean;
  source: string;
  embedUrl: string;
  year: string;
  roleLabel: string;
};

export const KIND_LABEL: Record<Kind, string> = {
  html: "HTML",
  python: "Python",
  godot: "Godot",
};
