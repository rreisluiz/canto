
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "access_grants": {
                  Row: {
                    "area": Database["public"]['Enums']["access_area"],"granted_at": string,"granted_by": string | null,"id": string,"level": Database["public"]['Enums']["access_level"],"ministry_id": string | null,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": Database["public"]['Enums']["access_area"],"granted_at"?: string,"granted_by"?: string | null,"id"?: string,"level": Database["public"]['Enums']["access_level"],"ministry_id"?: string | null,"person_id": string
                  }
                  Update: {
                    "area"?: Database["public"]['Enums']["access_area"],"granted_at"?: string,"granted_by"?: string | null,"id"?: string,"level"?: Database["public"]['Enums']["access_level"],"ministry_id"?: string | null,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "access_grants_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "access_grants_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "access_grants_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "access_grants_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "access_grants_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"announcement_targets": {
                  Row: {
                    "announcement_id": string,"created_at": string,"event_id": string | null,"id": string,"ministry_id": string | null,"person_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id": string,"created_at"?: string,"event_id"?: string | null,"id"?: string,"ministry_id"?: string | null,"person_id"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string,"created_at"?: string,"event_id"?: string | null,"id"?: string,"ministry_id"?: string | null,"person_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_targets_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_targets_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_targets_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_targets_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_targets_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_targets_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "audience": Database["public"]['Enums']["audience"],"body": string,"change": Json | null,"created_at": string,"created_by": string | null,"emailed_at": string | null,"event_id": string | null,"event_title_snapshot": string | null,"expires_at": string | null,"hidden_at": string | null,"id": string,"pinned": boolean,"publish_at": string,"send_email": boolean,"source": Database["public"]['Enums']["announcement_source"],"system_kind": Database["public"]['Enums']["system_kind"] | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: Database["public"]['Enums']["audience"],"body"?: string,"change"?: Json | null,"created_at"?: string,"created_by"?: string | null,"emailed_at"?: string | null,"event_id"?: string | null,"event_title_snapshot"?: string | null,"expires_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"pinned"?: boolean,"publish_at"?: string,"send_email"?: boolean,"source"?: Database["public"]['Enums']["announcement_source"],"system_kind"?: Database["public"]['Enums']["system_kind"] | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: Database["public"]['Enums']["audience"],"body"?: string,"change"?: Json | null,"created_at"?: string,"created_by"?: string | null,"emailed_at"?: string | null,"event_id"?: string | null,"event_title_snapshot"?: string | null,"expires_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"pinned"?: boolean,"publish_at"?: string,"send_email"?: boolean,"source"?: Database["public"]['Enums']["announcement_source"],"system_kind"?: Database["public"]['Enums']["system_kind"] | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"answer_links": {
                  Row: {
                    "created_at": string,"created_by": string | null,"event_id": string,"id": string,"ministry_id": string,"person_id": string,"sent_at": string | null,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"event_id": string,"id"?: string,"ministry_id": string,"person_id": string,"sent_at"?: string | null,"token"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"event_id"?: string,"id"?: string,"ministry_id"?: string,"person_id"?: string,"sent_at"?: string | null,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answer_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answer_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answer_links_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answer_links_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answer_links_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answer_links_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answer_links_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"assignment_log": {
                  Row: {
                    "action": string,"at": string,"event_ends_at": string,"event_id": string,"event_starts_at": string,"event_title": string,"id": string,"person_id": string,"position_id": string,"position_label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"at"?: string,"event_ends_at": string,"event_id": string,"event_starts_at": string,"event_title": string,"id"?: string,"person_id": string,"position_id": string,"position_label": string
                  }
                  Update: {
                    "action"?: string,"at"?: string,"event_ends_at"?: string,"event_id"?: string,"event_starts_at"?: string,"event_title"?: string,"id"?: string,"person_id"?: string,"position_id"?: string,"position_label"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignment_log_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignment_log_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"assignment_notes": {
                  Row: {
                    "assignment_id": string,"body": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"body": string,"updated_at"?: string
                  }
                  Update: {
                    "assignment_id"?: string,"body"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignment_notes_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: true
      referencedRelation: "assignments"
      referencedColumns: ["id"]
    }
                  ]
                },"assignments": {
                  Row: {
                    "created_at": string,"event_id": string,"id": string,"person_id": string,"position_id": string,"program_item_id": string | null,"responded_at": string | null,"status": Database["public"]['Enums']["assignment_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"id"?: string,"person_id": string,"position_id": string,"program_item_id"?: string | null,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["assignment_status"]
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"id"?: string,"person_id"?: string,"position_id"?: string,"program_item_id"?: string | null,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["assignment_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_position_id_fkey"
      columns: ["position_id"]
isOneToOne: false
      referencedRelation: "positions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_program_item_id_fkey"
      columns: ["program_item_id"]
isOneToOne: false
      referencedRelation: "program_items"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"event_id": string | null,"id": string,"kind": Database["public"]['Enums']["attachment_kind"],"label": string,"mime_type": string | null,"program_item_id": string | null,"program_item_song_id": string | null,"size_bytes": number | null,"song_id": string | null,"storage_path": string | null,"url": string | null,"visibility": Database["public"]['Enums']["visibility_level"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"event_id"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["attachment_kind"],"label": string,"mime_type"?: string | null,"program_item_id"?: string | null,"program_item_song_id"?: string | null,"size_bytes"?: number | null,"song_id"?: string | null,"storage_path"?: string | null,"url"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"event_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["attachment_kind"],"label"?: string,"mime_type"?: string | null,"program_item_id"?: string | null,"program_item_song_id"?: string | null,"size_bytes"?: number | null,"song_id"?: string | null,"storage_path"?: string | null,"url"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_program_item_id_fkey"
      columns: ["program_item_id"]
isOneToOne: false
      referencedRelation: "program_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_program_item_song_id_fkey"
      columns: ["program_item_song_id"]
isOneToOne: false
      referencedRelation: "program_item_songs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_song_id_fkey"
      columns: ["song_id"]
isOneToOne: false
      referencedRelation: "songs"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_notes": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string | null,"ends_on": string,"id": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by"?: string | null,"ends_on": string,"id"?: string,"starts_on": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"ends_on"?: string,"id"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_notes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calendar_notes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "body": string,"created_at": string,"deleted_at": string | null,"edited_at": string | null,"event_id": string,"id": string,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"deleted_at"?: string | null,"edited_at"?: string | null,"event_id": string,"id"?: string,"person_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"edited_at"?: string | null,"event_id"?: string,"id"?: string,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"email_outbox": {
                  Row: {
                    "attempts": number,"created_at": string,"dedupe_key": string,"html": string,"id": string,"kind": Database["public"]['Enums']["email_kind"],"last_error": string | null,"person_id": string | null,"scheduled_for": string,"sent_at": string | null,"status": Database["public"]['Enums']["email_status"],"subject": string,"text": string,"to_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key": string,"html": string,"id"?: string,"kind": Database["public"]['Enums']["email_kind"],"last_error"?: string | null,"person_id"?: string | null,"scheduled_for"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["email_status"],"subject": string,"text": string,"to_email": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string,"html"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["email_kind"],"last_error"?: string | null,"person_id"?: string | null,"scheduled_for"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["email_status"],"subject"?: string,"text"?: string,"to_email"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_outbox_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_outbox_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"event_categories": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"default_template_id": string | null,"default_visibility": Database["public"]['Enums']["visibility_level"],"id": string,"is_worship": boolean,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"default_template_id"?: string | null,"default_visibility"?: Database["public"]['Enums']["visibility_level"],"id"?: string,"is_worship"?: boolean,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"default_template_id"?: string | null,"default_visibility"?: Database["public"]['Enums']["visibility_level"],"id"?: string,"is_worship"?: boolean,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_categories_default_template_id_fkey"
      columns: ["default_template_id"]
isOneToOne: false
      referencedRelation: "program_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"event_guests": {
                  Row: {
                    "added_by": string | null,"created_at": string,"event_id": string,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"created_at"?: string,"event_id": string,"person_id": string
                  }
                  Update: {
                    "added_by"?: string | null,"created_at"?: string,"event_id"?: string,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_guests_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_guests_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_guests_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_guests_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_guests_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_guests_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "arrival_minutes": number,"cancel_reason": string | null,"category_id": string,"coordinator_id": string | null,"created_at": string,"created_by": string | null,"decision_id": string | null,"ends_at": string,"fixed_date": string | null,"fixed_schedule_id": string | null,"id": string,"location_id": string | null,"message_theme": string | null,"notes": string | null,"organizer_id": string | null,"passage": string | null,"program_edited_at": string | null,"program_published_at": string | null,"proposed_at": string | null,"series_id": string | null,"sermon_series_id": string | null,"sermon_summary": string | null,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"visibility": Database["public"]['Enums']["visibility_level"],"visibility_ministry_id": string | null,"worship_format_id": string | null,"worship_group_id": string | null,"write_deleted_announcement": undefined | null
                  }
                  ComputedFields: "write_deleted_announcement"
                  Insert: {
                    "arrival_minutes"?: number,"cancel_reason"?: string | null,"category_id": string,"coordinator_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"decision_id"?: string | null,"ends_at": string,"fixed_date"?: string | null,"fixed_schedule_id"?: string | null,"id"?: string,"location_id"?: string | null,"message_theme"?: string | null,"notes"?: string | null,"organizer_id"?: string | null,"passage"?: string | null,"program_edited_at"?: string | null,"program_published_at"?: string | null,"proposed_at"?: string | null,"series_id"?: string | null,"sermon_series_id"?: string | null,"sermon_summary"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"title": string,"visibility"?: Database["public"]['Enums']["visibility_level"],"visibility_ministry_id"?: string | null,"worship_format_id"?: string | null,"worship_group_id"?: string | null
                  }
                  Update: {
                    "arrival_minutes"?: number,"cancel_reason"?: string | null,"category_id"?: string,"coordinator_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"decision_id"?: string | null,"ends_at"?: string,"fixed_date"?: string | null,"fixed_schedule_id"?: string | null,"id"?: string,"location_id"?: string | null,"message_theme"?: string | null,"notes"?: string | null,"organizer_id"?: string | null,"passage"?: string | null,"program_edited_at"?: string | null,"program_published_at"?: string | null,"proposed_at"?: string | null,"series_id"?: string | null,"sermon_series_id"?: string | null,"sermon_summary"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"visibility"?: Database["public"]['Enums']["visibility_level"],"visibility_ministry_id"?: string | null,"worship_format_id"?: string | null,"worship_group_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "event_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_coordinator_id_fkey"
      columns: ["coordinator_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_coordinator_id_fkey"
      columns: ["coordinator_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_decision_id_fkey"
      columns: ["decision_id"]
isOneToOne: false
      referencedRelation: "meeting_decisions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_fixed_schedule_id_fkey"
      columns: ["fixed_schedule_id"]
isOneToOne: false
      referencedRelation: "fixed_schedules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_organizer_id_fkey"
      columns: ["organizer_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_organizer_id_fkey"
      columns: ["organizer_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_sermon_series_id_fkey"
      columns: ["sermon_series_id"]
isOneToOne: false
      referencedRelation: "sermon_series"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_visibility_ministry_id_fkey"
      columns: ["visibility_ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_worship_format_id_fkey"
      columns: ["worship_format_id"]
isOneToOne: false
      referencedRelation: "worship_formats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_worship_group_id_fkey"
      columns: ["worship_group_id"]
isOneToOne: false
      referencedRelation: "worship_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"fixed_schedules": {
                  Row: {
                    "active": boolean,"arrival_minutes": number,"category_id": string,"created_at": string,"end_time": string,"id": string,"location_id": string | null,"name": string,"start_time": string,"template_id": string | null,"visibility": Database["public"]['Enums']["visibility_level"],"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"arrival_minutes"?: number,"category_id": string,"created_at"?: string,"end_time": string,"id"?: string,"location_id"?: string | null,"name": string,"start_time": string,"template_id"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"],"weekday": number
                  }
                  Update: {
                    "active"?: boolean,"arrival_minutes"?: number,"category_id"?: string,"created_at"?: string,"end_time"?: string,"id"?: string,"location_id"?: string | null,"name"?: string,"start_time"?: string,"template_id"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"],"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "fixed_schedules_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "event_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fixed_schedules_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fixed_schedules_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "program_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"general_reminders": {
                  Row: {
                    "archived_at": string | null,"body": string,"created_at": string,"id": string,"sort_order": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"sort_order"?: number,"title": string
                  }
                  Update: {
                    "archived_at"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"sort_order"?: number,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"locations": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"name": string,"public": boolean,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name": string,"public"?: boolean,"sort_order"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"public"?: boolean,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"meeting_addenda": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"event_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"event_id": string,"id"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"event_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_addenda_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_addenda_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_addenda_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "meeting_records"
      referencedColumns: ["event_id"]
    }
                  ]
                },"meeting_decisions": {
                  Row: {
                    "body": string,"created_at": string,"due_on": string | null,"event_id": string,"id": string,"position": number,"responsible_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"due_on"?: string | null,"event_id": string,"id"?: string,"position"?: number,"responsible_id"?: string | null
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"due_on"?: string | null,"event_id"?: string,"id"?: string,"position"?: number,"responsible_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_decisions_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "meeting_records"
      referencedColumns: ["event_id"]
    },{
      foreignKeyName: "meeting_decisions_responsible_id_fkey"
      columns: ["responsible_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_decisions_responsible_id_fkey"
      columns: ["responsible_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_participants": {
                  Row: {
                    "created_at": string,"event_id": string,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"person_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_participants_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "meeting_records"
      referencedColumns: ["event_id"]
    },{
      foreignKeyName: "meeting_participants_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_participants_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_records": {
                  Row: {
                    "body": string,"closed_at": string | null,"closed_by": string | null,"created_at": string,"event_id": string,"open_to_leaders": boolean,"secretary_id": string | null,"started_at": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"event_id": string,"open_to_leaders"?: boolean,"secretary_id"?: string | null,"started_at"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "body"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"event_id"?: string,"open_to_leaders"?: boolean,"secretary_id"?: string | null,"started_at"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_records_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_event_id_fkey"
      columns: ["event_id"]
isOneToOne: true
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_event_id_fkey"
      columns: ["event_id"]
isOneToOne: true
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_secretary_id_fkey"
      columns: ["secretary_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_secretary_id_fkey"
      columns: ["secretary_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_records_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_topics": {
                  Row: {
                    "added_by": string | null,"created_at": string,"done": boolean,"event_id": string,"id": string,"position": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"created_at"?: string,"done"?: boolean,"event_id": string,"id"?: string,"position"?: number,"title": string
                  }
                  Update: {
                    "added_by"?: string | null,"created_at"?: string,"done"?: boolean,"event_id"?: string,"id"?: string,"position"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_topics_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_topics_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_topics_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "meeting_records"
      referencedColumns: ["event_id"]
    }
                  ]
                },"ministries": {
                  Row: {
                    "archived_at": string | null,"area": Database["public"]['Enums']["ministry_area"] | null,"created_at": string,"full_name": string | null,"guidelines": string | null,"id": string,"name": string,"serves": Database["public"]['Enums']["ministry_serves"],"serves_event_id": string | null,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"area"?: Database["public"]['Enums']["ministry_area"] | null,"created_at"?: string,"full_name"?: string | null,"guidelines"?: string | null,"id"?: string,"name": string,"serves"?: Database["public"]['Enums']["ministry_serves"],"serves_event_id"?: string | null,"sort_order"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"area"?: Database["public"]['Enums']["ministry_area"] | null,"created_at"?: string,"full_name"?: string | null,"guidelines"?: string | null,"id"?: string,"name"?: string,"serves"?: Database["public"]['Enums']["ministry_serves"],"serves_event_id"?: string | null,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ministries_serves_event_id_fkey"
      columns: ["serves_event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ministries_serves_event_id_fkey"
      columns: ["serves_event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"ministry_categories": {
                  Row: {
                    "category_id": string,"ministry_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"ministry_id": string
                  }
                  Update: {
                    "category_id"?: string,"ministry_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ministry_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "event_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ministry_categories_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    }
                  ]
                },"ministry_members": {
                  Row: {
                    "created_at": string,"id": string,"is_leader": boolean,"ministry_id": string,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_leader"?: boolean,"ministry_id": string,"person_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_leader"?: boolean,"ministry_id"?: string,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ministry_members_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ministry_members_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ministry_members_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"people": {
                  Row: {
                    "active": boolean,"announcements_seen_at": string | null,"created_at": string,"email": string | null,"email_prefs": NonNullable<Json>,"id": string,"invited_at": string | null,"last_digest_at": string | null,"name": string,"notes": string | null,"phone": string | null,"photo_path": string | null,"public_author_at": string | null,"public_caption": string | null,"role": Database["public"]['Enums']["app_role"],"theme": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"announcements_seen_at"?: string | null,"created_at"?: string,"email"?: string | null,"email_prefs"?: NonNullable<Json>,"id"?: string,"invited_at"?: string | null,"last_digest_at"?: string | null,"name": string,"notes"?: string | null,"phone"?: string | null,"photo_path"?: string | null,"public_author_at"?: string | null,"public_caption"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"theme"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"announcements_seen_at"?: string | null,"created_at"?: string,"email"?: string | null,"email_prefs"?: NonNullable<Json>,"id"?: string,"invited_at"?: string | null,"last_digest_at"?: string | null,"name"?: string,"notes"?: string | null,"phone"?: string | null,"photo_path"?: string | null,"public_author_at"?: string | null,"public_caption"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"theme"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"person_positions": {
                  Row: {
                    "created_at": string,"id": string,"person_id": string,"position_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"person_id": string,"position_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"person_id"?: string,"position_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "person_positions_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "person_positions_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "person_positions_position_id_fkey"
      columns: ["position_id"]
isOneToOne: false
      referencedRelation: "positions"
      referencedColumns: ["id"]
    }
                  ]
                },"positions": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"is_sermon": boolean,"ministry_id": string,"name": string,"slots": number,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"is_sermon"?: boolean,"ministry_id": string,"name": string,"slots"?: number,"sort_order"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"is_sermon"?: boolean,"ministry_id"?: string,"name"?: string,"slots"?: number,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "positions_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    }
                  ]
                },"program_history": {
                  Row: {
                    "created_at": string,"event_id": string,"id": number,"label": string,"person_id": string,"snapshot": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"id"?: never,"label": string,"person_id": string,"snapshot": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"id"?: never,"label"?: string,"person_id"?: string,"snapshot"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_history_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_history_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_history_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_history_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"program_item_adjustments": {
                  Row: {
                    "adjusted_at": string,"adjusted_by": string | null,"minutes": number | null,"program_item_id": string,"skipped": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "adjusted_at"?: string,"adjusted_by"?: string | null,"minutes"?: number | null,"program_item_id": string,"skipped"?: boolean
                  }
                  Update: {
                    "adjusted_at"?: string,"adjusted_by"?: string | null,"minutes"?: number | null,"program_item_id"?: string,"skipped"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_item_adjustments_adjusted_by_fkey"
      columns: ["adjusted_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_adjustments_adjusted_by_fkey"
      columns: ["adjusted_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_adjustments_program_item_id_fkey"
      columns: ["program_item_id"]
isOneToOne: true
      referencedRelation: "program_items"
      referencedColumns: ["id"]
    }
                  ]
                },"program_item_notes": {
                  Row: {
                    "author_id": string | null,"body": string,"id": string,"ministry_id": string | null,"program_item_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"id"?: string,"ministry_id"?: string | null,"program_item_id": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"id"?: string,"ministry_id"?: string | null,"program_item_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_item_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_notes_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_notes_program_item_id_fkey"
      columns: ["program_item_id"]
isOneToOne: false
      referencedRelation: "program_items"
      referencedColumns: ["id"]
    }
                  ]
                },"program_item_songs": {
                  Row: {
                    "created_at": string,"free_title": string | null,"id": string,"key": string | null,"notes": string | null,"position": number,"program_item_id": string,"song_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"free_title"?: string | null,"id"?: string,"key"?: string | null,"notes"?: string | null,"position": number,"program_item_id": string,"song_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"free_title"?: string | null,"id"?: string,"key"?: string | null,"notes"?: string | null,"position"?: number,"program_item_id"?: string,"song_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_item_songs_program_item_id_fkey"
      columns: ["program_item_id"]
isOneToOne: false
      referencedRelation: "program_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_songs_song_id_fkey"
      columns: ["song_id"]
isOneToOne: false
      referencedRelation: "songs"
      referencedColumns: ["id"]
    }
                  ]
                },"program_item_starts": {
                  Row: {
                    "program_item_id": string,"started_at": string,"started_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "program_item_id": string,"started_at"?: string,"started_by"?: string | null
                  }
                  Update: {
                    "program_item_id"?: string,"started_at"?: string,"started_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_item_starts_program_item_id_fkey"
      columns: ["program_item_id"]
isOneToOne: true
      referencedRelation: "program_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_starts_started_by_fkey"
      columns: ["started_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_item_starts_started_by_fkey"
      columns: ["started_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"program_item_types": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"program_items": {
                  Row: {
                    "created_at": string,"description": string | null,"ends_at": string | null,"event_id": string,"fixed_time": boolean,"id": string,"needed_position_id": string | null,"needs_song": boolean,"position": number,"starts_at": string,"title": string,"type_id": string | null,"visibility": Database["public"]['Enums']["visibility_level"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"ends_at"?: string | null,"event_id": string,"fixed_time"?: boolean,"id"?: string,"needed_position_id"?: string | null,"needs_song"?: boolean,"position": number,"starts_at": string,"title": string,"type_id"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"ends_at"?: string | null,"event_id"?: string,"fixed_time"?: boolean,"id"?: string,"needed_position_id"?: string | null,"needs_song"?: boolean,"position"?: number,"starts_at"?: string,"title"?: string,"type_id"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_items_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_items_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_items_needed_position_id_fkey"
      columns: ["needed_position_id"]
isOneToOne: false
      referencedRelation: "positions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_items_type_id_fkey"
      columns: ["type_id"]
isOneToOne: false
      referencedRelation: "program_item_types"
      referencedColumns: ["id"]
    }
                  ]
                },"program_template_items": {
                  Row: {
                    "created_at": string,"description": string | null,"duration_minutes": number | null,"fixed_time": boolean,"id": string,"ministry_id": string | null,"needed_position_id": string | null,"needs_song": boolean,"offset_minutes": number,"position": number,"template_id": string,"title": string,"type_id": string | null,"visibility": Database["public"]['Enums']["visibility_level"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"duration_minutes"?: number | null,"fixed_time"?: boolean,"id"?: string,"ministry_id"?: string | null,"needed_position_id"?: string | null,"needs_song"?: boolean,"offset_minutes": number,"position": number,"template_id": string,"title": string,"type_id"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"duration_minutes"?: number | null,"fixed_time"?: boolean,"id"?: string,"ministry_id"?: string | null,"needed_position_id"?: string | null,"needs_song"?: boolean,"offset_minutes"?: number,"position"?: number,"template_id"?: string,"title"?: string,"type_id"?: string | null,"visibility"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_template_items_ministry_id_fkey"
      columns: ["ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_template_items_needed_position_id_fkey"
      columns: ["needed_position_id"]
isOneToOne: false
      referencedRelation: "positions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_template_items_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "program_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "program_template_items_type_id_fkey"
      columns: ["type_id"]
isOneToOne: false
      referencedRelation: "program_item_types"
      referencedColumns: ["id"]
    }
                  ]
                },"program_templates": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reader_comments": {
                  Row: {
                    "approved_at": string | null,"body": string,"created_at": string,"id": string,"text_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"body": string,"created_at"?: string,"id"?: string,"text_id": string,"user_id"?: string
                  }
                  Update: {
                    "approved_at"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"text_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reader_comments_text_id_fkey"
      columns: ["text_id"]
isOneToOne: false
      referencedRelation: "texts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reader_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "readers"
      referencedColumns: ["user_id"]
    }
                  ]
                },"reader_messages": {
                  Row: {
                    "body": string,"contact": string,"created_at": string,"done_at": string | null,"id": string,"name": string,"text_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"contact"?: string,"created_at"?: string,"done_at"?: string | null,"id"?: string,"name": string,"text_id"?: string | null
                  }
                  Update: {
                    "body"?: string,"contact"?: string,"created_at"?: string,"done_at"?: string | null,"id"?: string,"name"?: string,"text_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reader_messages_text_id_fkey"
      columns: ["text_id"]
isOneToOne: false
      referencedRelation: "texts"
      referencedColumns: ["id"]
    }
                  ]
                },"readers": {
                  Row: {
                    "consent_at": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_at"?: string,"name": string,"user_id"?: string
                  }
                  Update: {
                    "consent_at"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sermon_series": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"description": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"site_texts": {
                  Row: {
                    "body": string,"key": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"key": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "body"?: string,"key"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_texts_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_texts_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"songs": {
                  Row: {
                    "archived_at": string | null,"artist": string | null,"created_at": string,"default_key": string | null,"hymnal_number": number | null,"id": string,"links": NonNullable<Json>,"notes": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"artist"?: string | null,"created_at"?: string,"default_key"?: string | null,"hymnal_number"?: number | null,"id"?: string,"links"?: NonNullable<Json>,"notes"?: string | null,"title": string
                  }
                  Update: {
                    "archived_at"?: string | null,"artist"?: string | null,"created_at"?: string,"default_key"?: string | null,"hymnal_number"?: number | null,"id"?: string,"links"?: NonNullable<Json>,"notes"?: string | null,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"space_booking_locations": {
                  Row: {
                    "booking_id": string,"location_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"location_id": string
                  }
                  Update: {
                    "booking_id"?: string,"location_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "space_booking_locations_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "space_bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "space_booking_locations_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"space_bookings": {
                  Row: {
                    "created_at": string,"created_by": string | null,"decision_id": string | null,"ends_at": string,"id": string,"kind": Database["public"]['Enums']["space_booking_kind"],"reason": string,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"decision_id"?: string | null,"ends_at": string,"id"?: string,"kind"?: Database["public"]['Enums']["space_booking_kind"],"reason": string,"starts_at": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"decision_id"?: string | null,"ends_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["space_booking_kind"],"reason"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "space_bookings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "space_bookings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "space_bookings_decision_id_fkey"
      columns: ["decision_id"]
isOneToOne: false
      referencedRelation: "meeting_decisions"
      referencedColumns: ["id"]
    }
                  ]
                },"team_messages": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"event_id": string,"from_ministry_id": string | null,"id": string,"to_ministry_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"event_id": string,"from_ministry_id"?: string | null,"id"?: string,"to_ministry_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"event_id"?: string,"from_ministry_id"?: string | null,"id"?: string,"to_ministry_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_messages_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_messages_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_messages_from_ministry_id_fkey"
      columns: ["from_ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_messages_to_ministry_id_fkey"
      columns: ["to_ministry_id"]
isOneToOne: false
      referencedRelation: "ministries"
      referencedColumns: ["id"]
    }
                  ]
                },"text_notes": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"quote": string,"text_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"quote"?: string,"text_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"quote"?: string,"text_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "text_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "text_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "text_notes_text_id_fkey"
      columns: ["text_id"]
isOneToOne: false
      referencedRelation: "texts"
      referencedColumns: ["id"]
    }
                  ]
                },"text_series": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"description": string,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"texts": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"created_by": string | null,"event_id": string | null,"featured": boolean,"id": string,"image_alt": string,"image_path": string | null,"kind": Database["public"]['Enums']["text_kind"],"publish_at": string | null,"quote": string,"series_id": string | null,"slug": string,"status": Database["public"]['Enums']["text_status"],"submitted_at": string | null,"summary": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"created_by"?: string | null,"event_id"?: string | null,"featured"?: boolean,"id"?: string,"image_alt"?: string,"image_path"?: string | null,"kind"?: Database["public"]['Enums']["text_kind"],"publish_at"?: string | null,"quote"?: string,"series_id"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["text_status"],"submitted_at"?: string | null,"summary"?: string,"title"?: string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"created_by"?: string | null,"event_id"?: string | null,"featured"?: boolean,"id"?: string,"image_alt"?: string,"image_path"?: string | null,"kind"?: Database["public"]['Enums']["text_kind"],"publish_at"?: string | null,"quote"?: string,"series_id"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["text_status"],"submitted_at"?: string | null,"summary"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "texts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "event_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "texts_series_id_fkey"
      columns: ["series_id"]
isOneToOne: false
      referencedRelation: "text_series"
      referencedColumns: ["id"]
    }
                  ]
                },"unavailability": {
                  Row: {
                    "created_at": string,"ends_on": string,"id": string,"note": string | null,"person_id": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_on": string,"id"?: string,"note"?: string | null,"person_id": string,"starts_on": string
                  }
                  Update: {
                    "created_at"?: string,"ends_on"?: string,"id"?: string,"note"?: string | null,"person_id"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "unavailability_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "unavailability_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                },"worship_formats": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"worship_groups": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "event_slots": {
                  Row: {
                    "ends_at": string | null,"id": string | null,"location_id": string | null,"proposed": boolean | null,"starts_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "ends_at"?: string | null,"id"?: string | null,"location_id"?: string | null,"proposed"?: never,"starts_at"?: string | null
                         }
                        Update: {
                           "ends_at"?: string | null,"id"?: string | null,"location_id"?: string | null,"proposed"?: never,"starts_at"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "events_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"people_public": {
                  Row: {
                    "id": string | null,"name": string | null,"photo_path": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "id"?: string | null,"name"?: string | null,"photo_path"?: string | null
                         }
                        Update: {
                           "id"?: string | null,"name"?: string | null,"photo_path"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"unavailability_dates": {
                  Row: {
                    "ends_on": string | null,"id": string | null,"person_id": string | null,"starts_on": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "ends_on"?: string | null,"id"?: string | null,"person_id"?: string | null,"starts_on"?: string | null
                         }
                        Update: {
                           "ends_on"?: string | null,"id"?: string | null,"person_id"?: string | null,"starts_on"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "unavailability_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "unavailability_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people_public"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "adjust_program_item":
{ Args: { "item": string,"new_minutes"?: number,"skip": boolean }; Returns: undefined
                           },
"announcement_targets_me":
{ Args: { "a": string }; Returns: boolean
                           },
"announcement_visible":
{ Args: { "a": string,"aud": Database["public"]['Enums']["audience"],"expires": string,"hidden": string,"published": string }; Returns: boolean
                           },
"answer_link":
{ Args: { "event": string,"ministry": string,"person": string,"sent"?: boolean }; Returns: string
                           },
"answer_link_open":
{ Args: { "t": string }; Returns: Json
                           },
"answer_link_reply":
{ Args: { "answer": Database["public"]['Enums']["assignment_status"],"reason"?: string,"t": string }; Returns: boolean
                           },
"apply_template_to_untouched":
{ Args: { "schedule": string }; Returns: {
              "skipped": number,"updated": number
            }[]
                           },
"assignment_is_mine":
{ Args: { "a": string }; Returns: boolean
                           },
"assignments_on_day":
{ Args: { "day": string }; Returns: {
              "ends_at": string,"event_id": string,"event_status": Database["public"]['Enums']["event_status"],"ministry_name": string,"ministry_sort_order": number,"person_id": string,"position_id": string,"position_name": string,"position_sort_order": number,"starts_at": string,"status": Database["public"]['Enums']["assignment_status"]
            }[]
                           },
"attachment_event":
{ Args: { "ev": string,"item": string,"use": string }; Returns: string
                           },
"attachment_item":
{ Args: { "item": string,"use": string }; Returns: string
                           },
"attachment_visible":
{ Args: { "ev": string,"item": string,"song": string,"use": string,"vis": Database["public"]['Enums']["visibility_level"] }; Returns: boolean
                           },
"belongs_to_ministry":
{ Args: { "m": string }; Returns: boolean
                           },
"biggest_attachments":
{ Args: { "n"?: number }; Returns: {
              "event_id": string,"event_starts_at": string,"event_title": string,"id": string,"label": string,"mime_type": string,"parent": string,"parent_title": string,"size_bytes": number,"song_id": string
            }[]
                           },
"book_space":
{ Args: { "booking_kind": Database["public"]['Enums']["space_booking_kind"],"decision"?: string,"from_at": string,"places": (string)[],"to_at": string,"why": string }; Returns: string
                           },
"can_attach_to":
{ Args: { "ev": string,"item": string,"song": string,"use": string }; Returns: boolean
                           },
"can_book_spaces":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_configure":
{ Args: { "part": string }; Returns: boolean
                           },
"can_edit_assignment":
{ Args: { "a": string }; Returns: boolean
                           },
"can_edit_event":
{ Args: { "e": string }; Returns: boolean
                           },
"can_edit_ministry":
{ Args: { "m": string }; Returns: boolean
                           },
"can_edit_people":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_edit_sermon":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_edit_worship":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_invite":
{ Args: { "p": string }; Returns: boolean
                           },
"can_post_announcement":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_publish_texts":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_run_program":
{ Args: { "e": string }; Returns: boolean
                           },
"can_view_announcement":
{ Args: { "a": string }; Returns: boolean
                           },
"can_view_attachment":
{ Args: { "a": string }; Returns: boolean
                           },
"can_view_event":
{ Args: { "e": string }; Returns: boolean
                           },
"can_view_item":
{ Args: { "i": string }; Returns: boolean
                           },
"can_view_minutes":
{ Args: { "e": string }; Returns: boolean
                           },
"can_view_program":
{ Args: { "e": string }; Returns: boolean
                           },
"can_view_topics":
{ Args: { "e": string }; Returns: boolean
                           },
"can_write_minutes":
{ Args: { "e": string }; Returns: boolean
                           },
"can_write_texts":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"comments_are_open":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"copy_schedule_template":
{ Args: { "event_ids": (string)[] }; Returns: undefined
                           },
"create_events":
{ Args: { "guest_ids"?: (string)[],"new_events": Json }; Returns: string[]
                           },
"current_person_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"delete_events":
{ Args: { "ids": (string)[] }; Returns: undefined
                           },
"email_recipients":
{ Args: Record<PropertyKey, never>; Returns: {
              "email": string,"email_prefs": Json,"last_digest_at": string,"last_sign_in_at": string,"name": string,"person_id": string
            }[]
                           },
"ensure_fixed_events":
{ Args: { "until"?: string }; Returns: number
                           },
"event_change_info":
{ Args: { "ev": Omit<Database["public"]['Tables']["events"]['Row'], Database["public"]['Tables']["events"]['ComputedFields']>,"old_ev": Omit<Database["public"]['Tables']["events"]['Row'], Database["public"]['Tables']["events"]['ComputedFields']> }; Returns: Json
                           },
"event_of_item":
{ Args: { "i": string }; Returns: string
                           },
"event_visible":
{ Args: { "e": string,"ministry": string,"organizer": string,"v": Database["public"]['Enums']["visibility_level"] }; Returns: boolean
                           },
"has_answered_assignments":
{ Args: { "e": string }; Returns: boolean
                           },
"has_grant":
{ Args: { "a": Database["public"]['Enums']["access_area"],"l": Database["public"]['Enums']["access_level"],"m"?: string }; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_assigned_to":
{ Args: { "e": string }; Returns: boolean
                           },
"is_guest_of":
{ Args: { "e": string }; Returns: boolean
                           },
"is_leader":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_leader_of":
{ Args: { "m": string }; Returns: boolean
                           },
"is_member":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_planner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_secretary":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_system_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"meeting_status":
{ Args: { "e": string }; Returns: {
              "closed_at": string,"reads_minutes": boolean,"secretary_id": string,"secretary_name": string,"started_at": string,"writes_minutes": boolean
            }[]
                           },
"minutes_open":
{ Args: { "e": string }; Returns: boolean
                           },
"on_event_team":
{ Args: { "e": string }; Returns: boolean
                           },
"people_access":
{ Args: Record<PropertyKey, never>; Returns: {
              "last_sign_in_at": string,"person_id": string
            }[]
                           },
"position_label":
{ Args: { "pos": string }; Returns: string
                           },
"public_attachments":
{ Args: { "e": string }; Returns: {
              "id": string,"kind": Database["public"]['Enums']["attachment_kind"],"label": string,"mime_type": string,"program_item_id": string,"program_item_song_id": string
            }[]
                           },
"public_comments":
{ Args: { "of_slug": string }; Returns: {
              "body": string,"created_at": string,"id": string,"name": string
            }[]
                           },
"public_event":
{ Args: { "e": string }; Returns: {
              "cancel_reason": string,"ends_at": string,"id": string,"is_worship": boolean,"location_id": string,"location_name": string,"message_theme": string,"passage": string,"preachers": (string)[],"published": boolean,"sermon_series": string,"sermon_summary": string,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"worship_format": string,"worship_group": string
            }[]
                           },
"public_events":
{ Args: { "from_at": string,"to_at": string }; Returns: {
              "cancel_reason": string,"ends_at": string,"id": string,"is_worship": boolean,"location_id": string,"location_name": string,"message_theme": string,"passage": string,"preachers": (string)[],"published": boolean,"sermon_series": string,"sermon_summary": string,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"worship_format": string,"worship_group": string
            }[]
                           },
"public_program":
{ Args: { "e": string }; Returns: {
              "ends_at": string,"id": string,"position": number,"songs": Json,"starts_at": string,"title": string
            }[]
                           },
"public_slots":
{ Args: { "from_at": string,"to_at": string }; Returns: {
              "ends_at": string,"location_id": string,"location_name": string,"starts_at": string
            }[]
                           },
"public_text_series":
{ Args: Record<PropertyKey, never>; Returns: {
              "description": string,"name": string,"next_at": string,"next_title": string,"slug": string,"texts": number
            }[]
                           },
"public_texts":
{ Args: { "how_many"?: number,"of_kind"?: Database["public"]['Enums']["text_kind"],"of_series"?: string,"one_slug"?: string }; Returns: {
              "author": string,"author_caption": string,"body": string,"featured": boolean,"id": string,"image_alt": string,"image_path": string,"kind": Database["public"]['Enums']["text_kind"],"minutes": number,"publish_at": string,"quote": string,"series_name": string,"series_slug": string,"slug": string,"summary": string,"title": string
            }[]
                           },
"publish_proposals":
{ Args: { "ids": (string)[] }; Returns: number
                           },
"reader_names":
{ Args: Record<PropertyKey, never>; Returns: {
              "name": string,"user_id": string
            }[]
                           },
"remember_program":
{ Args: { "e": string,"what": string }; Returns: undefined
                           },
"remove_from_ministry":
{ Args: { "ministry": string,"person": string }; Returns: undefined
                           },
"save_ministry":
{ Args: { "form": Json }; Returns: string
                           },
"search_songs":
{ Args: { "archived"?: boolean,"q"?: string }; Returns: {
              "archived_at": string,"artist": string,"default_key": string,"hymnal_number": number,"id": string,"last_sung_at": string,"links": Json,"notes": string,"times_sung": number,"title": string
            }[]
                           },
"send_reader_message":
{ Args: { "about": string,"contact": string,"message": string,"who": string }; Returns: boolean
                           },
"set_program_order":
{ Args: { "e": string,"ids": (string)[] }; Returns: undefined
                           },
"set_program_times":
{ Args: { "e": string,"times": Json }; Returns: undefined
                           },
"set_song_order":
{ Args: { "ids": (string)[],"item": string }; Returns: undefined
                           },
"set_template_order":
{ Args: { "ids": (string)[],"template": string }; Returns: undefined
                           },
"set_template_times":
{ Args: { "durations": (number)[],"ids": (string)[],"offsets": (number)[],"template": string }; Returns: undefined
                           },
"start_program_item":
{ Args: { "item": string }; Returns: undefined
                           },
"storage_usage":
{ Args: Record<PropertyKey, never>; Returns: {
              "bucket": string,"bytes": number,"files": number
            }[]
                           },
"undo_program":
{ Args: { "e": string }; Returns: string
                           },
"undo_program_start":
{ Args: { "e": string }; Returns: undefined
                           },
"update_events":
{ Args: { "changes": Json,"guest_event_ids"?: (string)[],"guest_ids"?: (string)[] }; Returns: undefined
                           },
"visibility_allows":
{ Args: { "e": string,"v": Database["public"]['Enums']["visibility_level"] }; Returns: boolean
                           },
"write_deleted_announcement":
{ Args: { "ev": Omit<Database["public"]['Tables']["events"]['Row'], Database["public"]['Tables']["events"]['ComputedFields']> }; Returns: undefined
                           },
"write_event_announcement":
{ Args: { "ev": Omit<Database["public"]['Tables']["events"]['Row'], Database["public"]['Tables']["events"]['ComputedFields']>,"kind": Database["public"]['Enums']["system_kind"],"old_ev": Omit<Database["public"]['Tables']["events"]['Row'], Database["public"]['Tables']["events"]['ComputedFields']> }; Returns: undefined
                           }
          }
          Enums: {
            "access_area": "agenda"|"celebrations"|"sermon"|"schedules"|"repertoire"|"communication"|"texts"|"people","access_level": "view"|"edit"|"publish","announcement_source": "manual"|"system","app_role": "admin"|"member"|"secretary"|"director","assignment_status": "pending"|"confirmed"|"declined","attachment_kind": "file"|"link","audience": "public"|"members"|"targeted","email_kind": "digest"|"reminder"|"urgent"|"announcement"|"leader_summary"|"test","email_status": "pending"|"sent"|"failed"|"skipped","event_status": "scheduled"|"cancelled","ministry_area": "worship"|"media","ministry_serves": "every_celebration"|"categories"|"one_event"|"none","space_booking_kind": "use"|"restriction","system_kind": "cancelled"|"reactivated"|"rescheduled"|"moved"|"deleted"|"over_restriction"|"space_freed","text_kind": "sermon"|"meditation"|"lesson"|"music","text_status": "draft"|"review"|"published","visibility_level": "public"|"members"|"team"|"ministry"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "access_area": ["agenda", "celebrations", "sermon", "schedules", "repertoire", "communication", "texts", "people"],"access_level": ["view", "edit", "publish"],"announcement_source": ["manual", "system"],"app_role": ["admin", "member", "secretary", "director"],"assignment_status": ["pending", "confirmed", "declined"],"attachment_kind": ["file", "link"],"audience": ["public", "members", "targeted"],"email_kind": ["digest", "reminder", "urgent", "announcement", "leader_summary", "test"],"email_status": ["pending", "sent", "failed", "skipped"],"event_status": ["scheduled", "cancelled"],"ministry_area": ["worship", "media"],"ministry_serves": ["every_celebration", "categories", "one_event", "none"],"space_booking_kind": ["use", "restriction"],"system_kind": ["cancelled", "reactivated", "rescheduled", "moved", "deleted", "over_restriction", "space_freed"],"text_kind": ["sermon", "meditation", "lesson", "music"],"text_status": ["draft", "review", "published"],"visibility_level": ["public", "members", "team", "ministry"]
          }
        }
} as const
