# Database — tables, rules and functions

Postgres on Supabase, 29 migrations in `supabase/migrations/`. The ones dated
`20261019` and before are version 1; `20261226…` are the new version. They only
add or convert: no row of version 1 is lost.

Three ideas explain most of it:

1. **Rows are protected in the database (RLS).** Each table has policies that
   say who reads and who writes. The same helper functions are used in all of
   them, so a rule is changed in one place.
2. **RLS chooses rows, not columns.** Where a visitor may see a row but not
   all of it, we use a function that returns chosen columns, or grant the
   columns one by one (`20261226100800_visitor_columns.sql`).
3. **Triggers keep promises no screen should have to remember**: the last
   leader stays, a closed ata doesn't change, a program that was edited is
   marked as edited.

## The main tables

```mermaid
erDiagram
  events ||--o{ program_items : "programa"
  program_items ||--o{ program_item_songs : "músicas"
  program_items ||--o{ program_item_notes : "apontamentos"
  songs ||--o{ program_item_songs : ""
  events ||--o{ assignments : "escalas"
  people ||--o{ assignments : ""
  positions ||--o{ assignments : ""
  ministries ||--o{ positions : ""
  ministries ||--o{ ministry_members : ""
  people ||--o{ ministry_members : ""
  people ||--o{ access_grants : "acessos"
  events ||--o| meeting_records : "ata"
  meeting_records ||--o{ meeting_decisions : ""
  events }o--o| sermon_series : "série"
  text_series ||--o{ texts : ""
  people ||--o{ texts : "assina"
  texts ||--o{ reader_comments : ""
  space_bookings ||--o{ space_booking_locations : ""
  locations ||--o{ space_booking_locations : ""
```

### People and access
| Table | What it holds |
| --- | --- |
| `people` | Everyone, with or without a login (`user_id`). `role`, `active`, contacts, theme, email preferences; `public_author_at` = agreed to sign texts in public |
| `people_public` (view) | Only id, name and photo: what members see of each other |
| `ministries` | `area` (worship, media or none), `guidelines`, where it serves (`ministry_serves`), `archived_at`. A **group** is a ministry without positions |
| `positions` | A função and how many people it needs (`slots`). `is_sermon` marks "Mensagem" |
| `ministry_members`, `person_positions` | Who belongs, who leads, what each one can do |
| `ministry_categories` | The kinds of event a ministry serves, when it isn't every Saturday |
| `access_grants` | "Quem pode o quê": person, area, level (view, edit, publish) and, for escalas, which ministry |

### Agenda
| Table | What it holds |
| --- | --- |
| `events` | Every event and celebration. `proposed_at` not null = a proposal, seen only by who plans |
| `fixed_schedules` | "Celebração de sábado": `ensure_fixed_events()` keeps one event per Saturday until the end of next year. `arrival_minutes` (also in `events`): how long before the program begins the team arrives |
| `event_categories`, `locations` | Lists of Configurações |
| `event_guests` | People called to one private event |
| `space_bookings` + `space_booking_locations` | Use of a space (cleaning, preparing) and restricted periods |
| `calendar_notes` | Notes only the leadership reads |
| `meeting_records`, `_topics`, `_participants`, `_decisions`, `_addenda` | Pauta, ata, who was there, decisões, and corrections after it closed |

Why a proposal is a column and not a third `event_status`: many queries read
"not cancelled" as "it happens". A new status would show proposals to members
in every place someone forgot it.

### The Saturday
| Table | What it holds |
| --- | --- |
| `program_items` | The program. `description` is public; `fixed_time` = doesn't move when the others do; `visibility` |
| `program_item_notes` | "Apontamentos": for everyone on duty (`ministry_id` null) or one ministry's own |
| `program_item_starts` | When an item really started, by "Começar o próximo". Written only by `start_program_item()` and `undo_program_start()` |
| `program_item_adjustments` | Quick changes on the live screen: another length for today, or skipped. The plan stays. Written only by `adjust_program_item()` |
| `program_item_songs` | Songs of an item, with the day's key |
| `program_history` | What "Desfazer" restores: the program as it was before my last change |
| `team_messages` | "Recados entre equipes" |
| `program_templates`, `program_template_items`, `program_item_types` | Models |
| `songs`, `worship_groups`, `worship_formats`, `sermon_series` | Repertório and Mensagem |

The preacher is not a column: it is whoever is escalado in the position marked
`is_sermon`. One fact in one place, so the two never disagree.

### Escalas
| Table | What it holds |
| --- | --- |
| `assignments` | Person, position, event, optional item, and the answer |
| `assignment_notes` | "Não posso porque…": read by that person and their leaders |
| `unavailability` | "Quando não posso" |
| `answer_links` | The personal link of one person on one event: a random token that ends with the event |
| `assignment_log` | What changed, for the morning email |

### Communication
| Table | What it holds |
| --- | --- |
| `announcements`, `announcement_targets` | Avisos, manual and automatic |
| `texts`, `text_series`, `text_notes` | Canto Diário and the notes of the review |
| `site_texts` | The public page's editable texts, by key |
| `reader_messages` | What visitors write to the team |
| `readers`, `reader_comments` | Accounts that only comment; a comment waits for approval |
| `comments`, `attachments` | Members' comments and files of an event |
| `email_outbox`, `general_reminders` | Emails to send and sent; reminders for who serves |

## Values that are code (enums)

`app_role` admin, director, secretary, member. `visibility_level` public, members,
team, ministry. `event_status` scheduled, cancelled. `assignment_status` pending,
confirmed, declined. `access_area` agenda, celebrations, sermon, schedules,
repertoire, communication, texts, people. `access_level` view, edit, publish.
`ministry_serves` every_celebration, categories, one_event, none. `text_kind`
sermon, meditation, lesson, music. `text_status` draft, review, published.
`space_booking_kind` use, restriction. `audience` public, members, targeted.

They are enums because the code behaves differently for each one. Everything
the community may want to rename is a table.

## Helper functions (used by the policies)

| Function | True when |
| --- | --- |
| `current_person_id()` | (returns) the active person of this login |
| `is_member()` | The login belongs to a person. A reader's login doesn't |
| `is_admin()` / `is_system_admin()` | Either administration / the technical one |
| `can_configure(part)` | Technical admin; the director only for templates, reminders, texts |
| `is_leader()`, `is_leader_of(m)`, `can_edit_ministry(m)` | Leads any / this ministry; may change its part |
| `has_grant(area, level, ministry)` | Was given that area at that level or higher |
| `is_planner()` | Plans the agenda: leader, admin, or the area Agenda |
| `can_book_spaces()` | The one rule for booking spaces; today the same as `is_planner()` |
| `can_edit_event(e)` | Admin, organizer, coordinator; on a fixed Saturday without a coordinator, any leader; on a proposal, any planner |
| `can_view_event(e)`, `can_view_item(i)`, `can_view_program(e)` | Visibility |
| `on_event_team(e)` | On duty that day, or leads: reads apontamentos and recados |
| `can_view_minutes(e)`, `can_write_minutes(e)` | The ata. Both administrations read every ata, and the page says so |
| `can_write_texts()`, `can_publish_texts()` | Canto Diário |

Most are `security definer`: they look at tables the person may not read, and
answer only yes or no.

## Functions the app calls to write

One call, all or nothing: `create_events`, `update_events`, `delete_events`,
`publish_proposals`, `book_space`, `set_program_times`, `set_program_order`,
`undo_program`, `save_ministry`, `set_template_times`,
`apply_template_to_untouched`, `answer_link` (makes the link).

## What a visitor can call

| Function | Returns |
| --- | --- |
| `public_events`, `public_event`, `public_program`, `public_attachments` | Public events and, once published, their public items |
| `public_slots` | When and where something else happens, never what: "Reservado" |
| `public_texts`, `public_text_series`, `public_comments` | Published texts; the author's name only with their consent |
| `send_reader_message` | Writes a message; at most 40 an hour in all, against spam |
| `answer_link_open`, `answer_link_reply` | Opens one escala by its token: first name, day, position. Closed after the event |

The preacher's name is the one name shown without that consent, by decision of
the developer (v1, 2026-10-18), because people come to hear someone.

## Triggers worth knowing

- `people_guard`: a person changes only their own phone, photo, theme and
  preferences; roles need `can_configure('access')`.
- `link_person_to_auth_user`: links a login to the person with the same email,
  **only after the email is confirmed**. Otherwise anyone could sign up with a
  leader's address and become that leader.
- `ministry_members_guard`: the last leader stays.
- `events_system_announcements`: automatic avisos when an event people count
  on changes. A proposal changes in silence.
- `touch_event_program`: marks a program as edited, so "Aplicar às próximas"
  leaves it alone.
- `meeting_records_guard`: a closed ata never changes; use an adendo.

## Files (Storage)

`fotos` and `anexos` are private: the app serves them after checking RLS.
`publico` is open: only pictures of Canto Diário go there.

## Checking the rules

```
node --env-file=.env.local scripts/check-rls.mts      # 122 checks, version 1's rules
node --env-file=.env.local scripts/check-access.mts   # 53 checks, the new ones
```
They sign in as the test users and try what each one can and can't do. Run
both after any change in a policy, on dev or local, never on production.
