---
name: domain-test
description: Write a pure business-rule function in src/lib/domain with Vitest tests (times, Agora/A seguir, setlist, overload, visibility, recurrence, WhatsApp text…). Use whenever logic can be expressed without database or React.
---

# Pure domain function + tests

## Where and how
- One topic per file: `src/lib/domain/program.ts`, test beside it:
  `src/lib/domain/program.test.ts`.
- **Pure:** inputs → output. No Supabase, no `fetch`, no React, no
  `Date.now()` inside: pass `now` as a parameter so tests control time.
- Plain TypeScript types defined in `src/lib/domain/types.ts` (not the
  generated DB types), so rules don't depend on table shapes.
- Times are `Date` (UTC instants). Formatting to `America/Sao_Paulo` lives
  only in `src/lib/domain/time.ts`.

## Test checklist (write these cases first)
1. The normal case from the real Saturday (use times from `docs/SEED.md`).
2. Empty input.
3. Boundaries: exactly at a start time, one minute before, after the last item.
4. The tricky one for that rule (medley of 2 songs, cancelled event ignored,
   declined assignment ignored, item with explicit end time…).

```ts
import { describe, it, expect } from 'vitest'
import { currentAndNext } from './program'

const at = (hhmm: string) => new Date(`2026-10-17T${hhmm}:00-03:00`)

describe('currentAndNext', () => {
  it('marks Louvor 1 as now and Louvor 2 as next at 10:05', () => {
    const r = currentAndNext(items, at('10:05'))
    expect(r.current?.title).toBe('Louvor 1')
    expect(r.next?.title).toBe('Louvor 2')
  })
})
```

## Done
`npm test` green; function exported with a one-line JSDoc in English saying
the rule in plain words.
