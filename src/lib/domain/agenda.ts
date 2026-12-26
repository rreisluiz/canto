// What the public pages know about a place taken by an event that isn't public.

/** "Reservado" for a visitor: when and where, nothing else (`public_slots`). */
export type AgendaSlot = {
  startsAt: Date;
  endsAt: Date;
  locationId: string | null;
  locationName: string | null;
};
