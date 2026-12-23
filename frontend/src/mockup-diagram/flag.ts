/** DIAGRAM-ALL-2810 (MOCKUP, never merged): "after" is `?mockup=meters-all`, "today" is `?mockup=meters` - the same invented tower (`&data=tower`). */
export const ALL = import.meta.env.DEV && /[?&]mockup=meters-all/.test(globalThis.location?.search ?? '');
