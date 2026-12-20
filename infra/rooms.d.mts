// The shape of infra/rooms.mjs, for the tests that read it.
export const ROOMS_URL: string;

export function roomsAddress(root: string, env?: Record<string, string | undefined>): { url: string; port: number; here: boolean };

export function whoIsAt(port: number): Promise<'rooms' | 'other' | null>;

export function openRooms(o: {
  root: string;
  port: number;
  web: string;
  loud?: boolean;
  wait?: number;
  onClose?: (said: string[]) => void;
}): Promise<{
  state: 'opened' | 'already' | 'taken' | 'failed';
  said: string[];
  pid?: number;
  stop: () => Promise<void>;
}>;
