# Seed data — Slice 1

Fictional contacts, real structure (from the community's earlier app).
Times are `America/Sao_Paulo`. The data lives in two places (Step 1.5.0):

- **Reference data** ("Ministries and positions", the group and
  "Settings") → the migration `20261017020111_reference_data.sql`, which runs
  on every database, dev and prod.
- **Demo data** (people, songs, events, program, assignments) →
  `supabase/seed.sql`, dev only.

Both are **idempotent**: rows are found by natural key (name, title,
event + position) with `on conflict do nothing` or `where not exists`, so
they can run twice without duplicates. Only the 5 events have fixed ids.

## People

Emails use `@canto.test` so they never reach a real inbox. Replace the
admin email with the developer's real email before seeding.

| Name | Email | Role | Ministries (L = leader) · positions |
| --- | --- | --- | --- |
| Luiz (the developer) | rluizreis.rodrigo@gmail.com | admin | Mensagem |
| Alexandre | alexandre@canto.test | member | Mensagem (L), Dízimos e Ofertas (L) |
| Beatriz | bea@canto.test | member | Louvor (L) · Ministração, Vocal |
| Andréa | dea@canto.test | member | Louvor · Ministração, Vocal |
| Kadu | — | — | Louvor · Vocal; Mídia e Comunicação · Filmagem |
| Rennan | — | — | Louvor · Vocal, Violão |
| Victor | victor@canto.test | member | Louvor · Teclado |
| Abimael | — | — | Louvor · Violão |
| Manu | — | — | Louvor · Violão, Bateria |
| Juliana | jul@canto.test | member | Recepção (L); Mídia e Comunicação · Fotografia |
| Ruan | — | — | Recepção; Mídia e Comunicação · Edição de vídeo |
| Adilza | — | — | Epokids |
| Pedro | — | — | Vem pra Poltrona |
| Débora | deb@canto.test | member | Vem pra Poltrona; Mídia e Comunicação (L) · Postagem nas redes |
| Alice | — | — | Áudio (L) · Operação de som |
| Nicolas | nic@canto.test | member | none (plain member: no ministry, no assignments) |

(— = no contact yet, no login: shows that people without login work.)

## Ministries and positions

| Short name | Full name | Area | Positions | Guidelines (Orientações) |
| --- | --- | --- | --- | --- |
| Louvor | Ministério de Louvor | worship | Ministração, Vocal, Teclado, Violão, Bateria | Subir nos momentos certos, sem deixar vácuos na programação. · Verificar afinação e cabos antes do início; remover só com o ok do Áudio. · Subir pela lateral direita e descer dividido pelas laterais. |
| Mídia e Comunicação | Ministério de Mídia e Comunicação | media | Fotografia, Filmagem, Transmissão, Edição de vídeo, Postagem nas redes | — |
| Recepção | Ministério de Recepção | — | Recepção | Direcionar visitantes com atenção e cuidado. · Manter a porta fechada e ajudar na passagem das crianças. · Deixar duas rodas de cadeiras brancas e ajudar a organizar as cadeiras acolchoadas ao fim da primeira parte. · Uma pessoa posiciona e retira o púlpito. |
| Epokids | Ministério Infantil (Epokids) | — | Responsável | — |
| Dízimos e Ofertas | Ministério de Dízimos e Ofertas | — | Responsável, Oração da oferta | — |
| Áudio | Ministério de Áudio | — | Operação de som | Passagem de som finalizada às 09:40. |
| Mensagem | Ministério da Mensagem | — | Mensagem, Oração | — |
| Vem pra Poltrona | Vem pra Poltrona | — | Condução | — |

Group (no positions): **Liderança geral** — the developer, Alexandre, Beatriz, Juliana, Débora, Alice.

## Settings

- Locations: Salão principal, Sala 2.
- Event categories: Celebração (`is_worship`, default `public`), Ensaio
  (`members`), Reunião (`members`), Evento extra (`public`), Uso externo (`team`).
- Program item types: Preparação, Ambientação, Abertura, Louvor, Ofertório,
  Oração, Mensagem, Momento CASA, Vem pra Poltrona, Encerramento.

## Songs

| Title | Default key | Links |
| --- | --- | --- |
| Sede | D | Cifra, YouTube (placeholder URLs `https://example.com/...`) |
| Tu és | G | Cifra |
| Águas Purificadoras | A | Cifra, YouTube |
| Santo pra sempre | E | Cifra |
| Obrigado | C | Cifra |
| Eu me rendo | A | Cifra, Spotify |

## Events

1. **Celebração** — sáb 17 out 2026, 09:30–12:25, Salão principal, public.
2. **Ensaio do louvor** — sáb 17 out 2026, 14:30–16:00, Salão principal, members.
3. **Reunião de líderes** — qua 21 out 2026, 19:30–21:00, Sala 2, members, **cancelled** ("Remarcada para 28/10").
4. **Celebração** — sáb 24 out 2026, 09:30–12:25, Salão principal, public (same program, fewer assignments).
5. **Uso externo** — dom 18 out 2026, 15:00–18:00, Sala 2, team (appears as "Reservado" later).

Since Slice 3 the two Celebrações are Saturdays of the fixed schedule
("Celebração de sábado"): the seed links them to it, after removing an
untouched copy the generator may have made of 24 Oct. Every other Saturday
through 31 Dec of next year comes from `ensure_fixed_events()` (migration
and daily cron), as a rascunho with the template's program.

## Program of the 17 Oct celebration

| # | Start | End | Title | Type | Visibility | Songs (key) | Assigned |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 09:30 | | Abertura dos portões e passagem de som | Preparação | team | | Alice (Áudio) |
| 2 | 09:40 | | Preparação da celebração (revisão e oração da equipe às 09:45) | Preparação | team | | |
| 3 | 09:50 | | Ambientação instrumental | Ambientação | public | (Instrumental) — free title | Victor, Abimael |
| 4 | 10:00 | | Abertura com oração | Abertura | public | | Alexandre (Mensagem · Oração) |
| 5 | 10:03 | | Louvor 1 | Louvor | public | Sede (D) | |
| 6 | 10:09 | | Louvor 2 | Louvor | public | Tu és (G) + Águas Purificadoras (A) | |
| 7 | 10:15 | | Louvor 3 | Louvor | public | Santo pra sempre (E) | |
| 8 | 10:16 | | Ofertório | Ofertório | public | | Alexandre (Dízimos e Ofertas · Responsável) |
| 9 | 10:20 | | Música do ofertório | Ofertório | public | Obrigado (C) | |
| 10 | 10:23 | | Oração da oferta | Oração | public | | Alexandre (Oração da oferta) |
| 11 | 10:25 | | Mensagem | Mensagem | public | | Alexandre (Mensagem) |
| 12 | 11:10 | | Louvor de apelo | Louvor | public | Eu me rendo (A) | |
| 13 | 11:15 | | Oração final | Oração | public | | Alexandre (Mensagem · Oração) |
| 14 | 11:17 | 11:35 | Momento CASA | Momento CASA | public | | |
| 15 | 11:36 | 12:20 | Vem pra Poltrona | Vem pra Poltrona | public | | Pedro, Débora (Condução) |
| 16 | 12:25 | | Fim da celebração | Encerramento | public | | |

Event-wide assignments (no program item): Louvor — Beatriz (Ministração,
confirmed), Andréa (Vocal, confirmed), Kadu (Vocal, pending), Rennan (Vocal,
pending), Victor (Teclado, confirmed), Abimael (Violão, confirmed), Manu
(Bateria, confirmed); Recepção — Juliana (confirmed), Ruan (declined); Epokids
— Adilza (confirmed); Mídia — Juliana (Fotografia, confirmed), Kadu (Filmagem,
pending: overlaps with Vocal on purpose, for the future warning). Give the
developer (admin) one pending assignment too (e.g. Mensagem · Oração on
item 13 instead of Alexandre) so Confirmar/Recusar can be tested.

24 Oct: same 16 items (copy), songs only on Louvor 1 and 2, and Louvor
Ministração + Vocal assignments only.
