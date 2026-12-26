# Launch — from an empty prod to the community using Canto

> Written for version 1. The new version is built (`docs/STATUS.md`): the steps still
> apply, but some screens and names changed. Compare with `docs/FEATURES.md`.

This checklist is for the developer, after the last deploy guide
(`docs/v1/deploy/SPEC-7-DEPLOY.md`) ran on prod. Until now prod has had no real
data (CLAUDE.md, "Dev for testing, prod once per slice"). Launch is the
moment that rule ends: from step 2 on, everything you enter in prod is real.

Work in this order. Each step says **where** (a screen in the app, a
dashboard, or a talk with people) and **how you know it is done**. Tick the
boxes as you go; keep notes of decisions in `docs/DECISIONS.md`.

Everything in steps 2–5 is done **in the app**, signed in as Administrador.
No SQL.

---

## 1. Confirm the content with the community (a meeting, no app)

Bring a printed copy of what dev has (the seed in `supabase/seed.sql` and
`docs/SEED.md`) and confirm or correct each list:

- [ ] **Saturday:** start and end time (dev: 09:30–12:25), place, who sees
      it (Público), and every item of the template "Sábado — Celebração"
      with its time, type, visibility, and what it needs (a position, a
      song).
- [ ] **Locais:** names, order, and which ones appear on the public agenda.
- [ ] **Categorias de evento:** names, who sees a new event by default, and
      which template each one gets.
- [ ] **Tipos de item:** the labels of program items.
- [ ] **Ministérios and their funções:** short name, full name, positions
      (Vocal, Teclado, Fotografia…), which one is "Mensagem" (the sermon
      position), and each ministry's **Orientações**.
- [ ] **Líderes:** who leads each ministry and group (at least one each).
- [ ] **Grupos:** e.g. Liderança geral, small groups (they get avisos, never
      escalas).
- [ ] **Grupos e formatos do louvor:** e.g. Ministério de Louvor Epopeia,
      Ministério EON; Acústico, Banda.
- [ ] **Lembretes gerais:** what everyone who serves should remember.
- [ ] **Who is the Secretaria** (registers people and their contacts).

Done when: every list above has an answer written down.

## 2. Enter the content in prod (the app, as Administrador)

- [ ] **Configurações → Locais, Categorias de evento, Tipos de item,
      Modelos de programação, Grupos e formatos do louvor, Lembretes
      gerais:** rename, reorder (↑ ↓), add what is missing and **Arquivar**
      what the community doesn't use (nothing is deleted; Restaurar brings
      it back).
- [ ] **Configurações → Modelo da Celebração:** the Saturday times, place
      and visibility (Salvar horário), then the template's items.
- [ ] Still there: **Aplicar às próximas celebrações**. Every future
      Saturday nobody touched gets the new program, times and place.
- [ ] **Pessoas → Ministérios e grupos:** for each ministry, its positions
      (the admin adds and renames them) and its **Orientações**; "+ Novo
      grupo" for each group.

Done when: Celebração → the next Saturday shows the confirmed program, and
Configurações shows only the lists the community uses.

## 3. People (the app: Pessoas)

- [ ] **Pessoas → Papel:** choose the Secretaria (a person with a login
      first: invite them in step 4's first wave, then set the role).
- [ ] **Pessoas → + Adicionar pessoa** for everyone who serves or should get
      avisos. The name is enough; add phone, email and photo when you have
      them. Never invent an email: a wrong email can't be fixed in the app
      once invited (`docs/PRODUCTION.md` → "A login with the wrong email").
- [ ] **Ministérios e grupos:** put each person in their ministries and
      groups, tick their positions and mark the **Líder**.

Done when: each ministry's team in Ministérios e grupos matches the list
from step 1.

## 4. Invite in small waves (the app: Pessoas → Convidar para o app)

Gmail sends about 500 emails a day, counting login codes; the app stops at
400 (Configurações → E-mails shows today's count). Small waves also keep
questions manageable.

- [ ] **Wave 1, the leaders.** Tell them on WhatsApp first ("you'll get an
      email from Canto with a code"); then invite. Help each one sign in once
      on their phone and add the app to the home screen.
- [ ] Check **Configurações → E-mails**: no "Falhou". A failed one has
      "Reenviar"; if every email fails, see `docs/PRODUCTION.md` → Gmail.
- [ ] **Wave 2, one ministry at a time**, the leader of that ministry next
      to you (or on the phone) to answer questions.
- [ ] People without an email stay without a login: they can still be
      scheduled and appear in the WhatsApp texts.

Done when: Pessoas → filter "Ativo" lists everyone who should use the app.

## 5. The first month

- [ ] Leaders fill the escalas of the first month (Louvor, Mídia e
      Comunicação, Escalas gerais) and the songs.
- [ ] **Publish** the first celebrations (Programação → the celebration →
      "Publicar programação"). Members see a draft only as "Programação em
      preparação".
- [ ] Send the month's escalas on WhatsApp ("Copiar mês p/ WhatsApp" in
      Louvor, Mídia and Escalas gerais) with the app link
      `https://canto-epopeia.vercel.app`.
- [ ] The next morning, check that the morning emails left (Configurações →
      E-mails, "Resumo da manhã") and ask two people whether they got one.

## 6. The public agenda and search engines (a decision)

`/agenda` is public but asks search engines not to list it (`noindex`, in
`src/app/agenda/layout.tsx`).

- [ ] Decide with the leadership whether Google may list it (people could
      find the celebration times by searching "Epopeia celebração").
- [ ] If yes: remove the `robots` line from `src/app/agenda/layout.tsx`, on
      a new branch, and deploy it (lint, typecheck, test, build, merge,
      push). Record the decision in `docs/DECISIONS.md`.

## 7. Weekly backup routine

- [ ] Set it up once: `docs/PRODUCTION.md` → "Backups" (install the
      PostgreSQL 17 command line tools, make a private folder).
- [ ] Put a weekly reminder in your phone (e.g. Sunday evening) and run it.
- [ ] After the first one, run its check (the file lists `people` and
      `events` rows) so you know the backup really has the data.

## 8. Remove the developer's test data from prod

The deploy guides' smoke tests may have left rows in prod. In the app:

- [ ] Calendário: **Excluir** the test events (or Cancelar, for a fixed
      celebration: those are never deleted).
- [ ] Mídia e Comunicação → Avisos: **Excluir** the test avisos.
- [ ] Remove test files and comments where they were added (×, Remover).
- [ ] Pessoas: **Desativar** any test person (people are never deleted in
      the app; a deactivated person has no access and leaves the lists).
- [ ] Supabase prod → Authentication → Users: delete test logins that are
      not real people.
- [ ] Ask Claude Code for a read-only query that lists what is left
      (events, avisos, attachments, comments, people) and run it in the prod
      SQL editor.

Done when: the lists show only real people and real events.
