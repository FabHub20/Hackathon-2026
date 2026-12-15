import "server-only";

import { cookies } from "next/headers";

import { secureCookie } from "./session";

export const accessKinds = ["registration", "sponsorship", "booking"] as const;

export type AccessKind = (typeof accessKinds)[number];

export function isAccessKind(value: string): value is AccessKind {
  return (accessKinds as readonly string[]).includes(value);
}

const cookieName = (kind: AccessKind) => `fl_access_${kind}`;

/** Session cookie only: the link is forgotten when the browser closes, as on a shared device. */
export async function rememberAccessToken(kind: AccessKind, token: string): Promise<void> {
  (await cookies()).set(cookieName(kind), token, secureCookie);
}

export async function forgetAccessToken(kind: AccessKind): Promise<void> {
  (await cookies()).delete({ name: cookieName(kind), path: secureCookie.path });
}

export async function accessToken(kind: AccessKind): Promise<string | undefined> {
  return (await cookies()).get(cookieName(kind))?.value;
}
