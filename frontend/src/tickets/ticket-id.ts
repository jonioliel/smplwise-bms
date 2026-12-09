/** A ticket id as the server makes them (16 hex characters): `#/tickets/<id>` is the full-screen detail, never a scope.
 * ENTRY-DIET-2610: a module of its own so the shell's route test does not pull tickets/model (and the ticket dictionaries it imports)
 * into the entry chunk; tickets/model re-exports it. */
export function isTicketId(s: string | undefined): boolean {
  return !!s && /^[0-9a-f]{16}$/.test(s);
}
