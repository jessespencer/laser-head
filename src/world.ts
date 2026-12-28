// The public contract deliberately excludes local run history, eye coordinates
// and the browser's local playerToken.
export const worldNotice = 1;
export interface WorldEntry {
  name: string;
  score: number;
  portrait: string | null;
  defaultHead: boolean;
  mine: boolean;
}

export interface WorldBoard {
  top: WorldEntry[];
  own: WorldEntry | null;
}

export function validInitials(name: unknown): name is string {
  return typeof name === "string" && /^[A-Z0-9]{3}$/.test(name);
}
