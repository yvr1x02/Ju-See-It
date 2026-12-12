import "server-only";
import { cookies } from "next/headers";
import { parseSession, sessionCookie, type Session } from "./session";

/** The logged-in user's session, or null. Reading cookies makes the page dynamic. */
export async function getSession(): Promise<Session | null> {
  return parseSession((await cookies()).get(sessionCookie)?.value);
}
