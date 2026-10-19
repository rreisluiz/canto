export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      announcement_targets: {
        Row: {
          announcement_id: string
          created_at: string
          event_id: string | null
          id: string
          ministry_id: string | null
          person_id: string | null
        }
        Insert: {
          announcement_id: string
          created_at?: string
          event_id?: string | null
          id?: string
          ministry_id?: string | null
          person_id?: string | null
        }
        Update: {
          announcement_id?: string
          created_at?: string
          event_id?: string | null
          id?: string
          ministry_id?: string | null
          person_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcement_targets_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_targets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_targets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_targets_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_targets_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_targets_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience: Database["public"]["Enums"]["audience"]
          body: string
          change: Json | null
          created_at: string
          created_by: string | null
          emailed_at: string | null
          event_id: string | null
          event_title_snapshot: string | null
          expires_at: string | null
          hidden_at: string | null
          id: string
          pinned: boolean
          publish_at: string
          send_email: boolean
          source: Database["public"]["Enums"]["announcement_source"]
          system_kind: Database["public"]["Enums"]["system_kind"] | null
          title: string
          updated_at: string
        }
        Insert: {
          audience?: Database["public"]["Enums"]["audience"]
          body?: string
          change?: Json | null
          created_at?: string
          created_by?: string | null
          emailed_at?: string | null
          event_id?: string | null
          event_title_snapshot?: string | null
          expires_at?: string | null
          hidden_at?: string | null
          id?: string
          pinned?: boolean
          publish_at?: string
          send_email?: boolean
          source?: Database["public"]["Enums"]["announcement_source"]
          system_kind?: Database["public"]["Enums"]["system_kind"] | null
          title: string
          updated_at?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["audience"]
          body?: string
          change?: Json | null
          created_at?: string
          created_by?: string | null
          emailed_at?: string | null
          event_id?: string | null
          event_title_snapshot?: string | null
          expires_at?: string | null
          hidden_at?: string | null
          id?: string
          pinned?: boolean
          publish_at?: string
          send_email?: boolean
          source?: Database["public"]["Enums"]["announcement_source"]
          system_kind?: Database["public"]["Enums"]["system_kind"] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_log: {
        Row: {
          action: string
          at: string
          event_ends_at: string
          event_id: string
          event_starts_at: string
          event_title: string
          id: string
          person_id: string
          position_id: string
          position_label: string
        }
        Insert: {
          action: string
          at?: string
          event_ends_at: string
          event_id: string
          event_starts_at: string
          event_title: string
          id?: string
          person_id: string
          position_id: string
          position_label: string
        }
        Update: {
          action?: string
          at?: string
          event_ends_at?: string
          event_id?: string
          event_starts_at?: string
          event_title?: string
          id?: string
          person_id?: string
          position_id?: string
          position_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_log_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_log_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          created_at: string
          event_id: string
          id: string
          person_id: string
          position_id: string
          program_item_id: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["assignment_status"]
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          person_id: string
          position_id: string
          program_item_id?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["assignment_status"]
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          person_id?: string
          position_id?: string
          program_item_id?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["assignment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "assignments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_program_item_id_fkey"
            columns: ["program_item_id"]
            isOneToOne: false
            referencedRelation: "program_items"
            referencedColumns: ["id"]
          },
        ]
      }
      attachments: {
        Row: {
          created_at: string
          created_by: string | null
          event_id: string | null
          id: string
          kind: Database["public"]["Enums"]["attachment_kind"]
          label: string
          mime_type: string | null
          program_item_id: string | null
          program_item_song_id: string | null
          size_bytes: number | null
          song_id: string | null
          storage_path: string | null
          url: string | null
          visibility: Database["public"]["Enums"]["visibility_level"]
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          id?: string
          kind: Database["public"]["Enums"]["attachment_kind"]
          label: string
          mime_type?: string | null
          program_item_id?: string | null
          program_item_song_id?: string | null
          size_bytes?: number | null
          song_id?: string | null
          storage_path?: string | null
          url?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["attachment_kind"]
          label?: string
          mime_type?: string | null
          program_item_id?: string | null
          program_item_song_id?: string | null
          size_bytes?: number | null
          song_id?: string | null
          storage_path?: string | null
          url?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Relationships: [
          {
            foreignKeyName: "attachments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_program_item_id_fkey"
            columns: ["program_item_id"]
            isOneToOne: false
            referencedRelation: "program_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_program_item_song_id_fkey"
            columns: ["program_item_song_id"]
            isOneToOne: false
            referencedRelation: "program_item_songs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          event_id: string
          id: string
          person_id: string
        }
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          event_id: string
          id?: string
          person_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          event_id?: string
          id?: string
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string
          html: string
          id: string
          kind: Database["public"]["Enums"]["email_kind"]
          last_error: string | null
          person_id: string | null
          scheduled_for: string
          sent_at: string | null
          status: Database["public"]["Enums"]["email_status"]
          subject: string
          text: string
          to_email: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key: string
          html: string
          id?: string
          kind: Database["public"]["Enums"]["email_kind"]
          last_error?: string | null
          person_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_status"]
          subject: string
          text: string
          to_email: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string
          html?: string
          id?: string
          kind?: Database["public"]["Enums"]["email_kind"]
          last_error?: string | null
          person_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_status"]
          subject?: string
          text?: string
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      event_categories: {
        Row: {
          archived_at: string | null
          created_at: string
          default_template_id: string | null
          default_visibility: Database["public"]["Enums"]["visibility_level"]
          id: string
          is_worship: boolean
          name: string
          sort_order: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          default_template_id?: string | null
          default_visibility?: Database["public"]["Enums"]["visibility_level"]
          id?: string
          is_worship?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          default_template_id?: string | null
          default_visibility?: Database["public"]["Enums"]["visibility_level"]
          id?: string
          is_worship?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_categories_default_template_id_fkey"
            columns: ["default_template_id"]
            isOneToOne: false
            referencedRelation: "program_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      event_guests: {
        Row: {
          added_by: string | null
          created_at: string
          event_id: string
          person_id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          event_id: string
          person_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          event_id?: string
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_guests_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          cancel_reason: string | null
          category_id: string
          created_at: string
          created_by: string | null
          ends_at: string
          fixed_date: string | null
          fixed_schedule_id: string | null
          id: string
          location_id: string | null
          message_theme: string | null
          notes: string | null
          organizer_id: string | null
          program_edited_at: string | null
          program_published_at: string | null
          series_id: string | null
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          title: string
          visibility: Database["public"]["Enums"]["visibility_level"]
          visibility_ministry_id: string | null
          worship_format_id: string | null
          worship_group_id: string | null
        }
        Insert: {
          cancel_reason?: string | null
          category_id: string
          created_at?: string
          created_by?: string | null
          ends_at: string
          fixed_date?: string | null
          fixed_schedule_id?: string | null
          id?: string
          location_id?: string | null
          message_theme?: string | null
          notes?: string | null
          organizer_id?: string | null
          program_edited_at?: string | null
          program_published_at?: string | null
          series_id?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          title: string
          visibility?: Database["public"]["Enums"]["visibility_level"]
          visibility_ministry_id?: string | null
          worship_format_id?: string | null
          worship_group_id?: string | null
        }
        Update: {
          cancel_reason?: string | null
          category_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string
          fixed_date?: string | null
          fixed_schedule_id?: string | null
          id?: string
          location_id?: string | null
          message_theme?: string | null
          notes?: string | null
          organizer_id?: string | null
          program_edited_at?: string | null
          program_published_at?: string | null
          series_id?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          title?: string
          visibility?: Database["public"]["Enums"]["visibility_level"]
          visibility_ministry_id?: string | null
          worship_format_id?: string | null
          worship_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_fixed_schedule_id_fkey"
            columns: ["fixed_schedule_id"]
            isOneToOne: false
            referencedRelation: "fixed_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_visibility_ministry_id_fkey"
            columns: ["visibility_ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_worship_format_id_fkey"
            columns: ["worship_format_id"]
            isOneToOne: false
            referencedRelation: "worship_formats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_worship_group_id_fkey"
            columns: ["worship_group_id"]
            isOneToOne: false
            referencedRelation: "worship_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      fixed_schedules: {
        Row: {
          active: boolean
          category_id: string
          created_at: string
          end_time: string
          id: string
          location_id: string | null
          name: string
          start_time: string
          template_id: string | null
          visibility: Database["public"]["Enums"]["visibility_level"]
          weekday: number
        }
        Insert: {
          active?: boolean
          category_id: string
          created_at?: string
          end_time: string
          id?: string
          location_id?: string | null
          name: string
          start_time: string
          template_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
          weekday: number
        }
        Update: {
          active?: boolean
          category_id?: string
          created_at?: string
          end_time?: string
          id?: string
          location_id?: string | null
          name?: string
          start_time?: string
          template_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "fixed_schedules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fixed_schedules_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fixed_schedules_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "program_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      general_reminders: {
        Row: {
          archived_at: string | null
          body: string
          created_at: string
          id: string
          sort_order: number
          title: string
        }
        Insert: {
          archived_at?: string | null
          body?: string
          created_at?: string
          id?: string
          sort_order?: number
          title: string
        }
        Update: {
          archived_at?: string | null
          body?: string
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          public: boolean
          sort_order: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          public?: boolean
          sort_order?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          public?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      ministries: {
        Row: {
          area: Database["public"]["Enums"]["ministry_area"] | null
          created_at: string
          full_name: string | null
          guidelines: string | null
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          area?: Database["public"]["Enums"]["ministry_area"] | null
          created_at?: string
          full_name?: string | null
          guidelines?: string | null
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          area?: Database["public"]["Enums"]["ministry_area"] | null
          created_at?: string
          full_name?: string | null
          guidelines?: string | null
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      ministry_members: {
        Row: {
          created_at: string
          id: string
          is_leader: boolean
          ministry_id: string
          person_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_leader?: boolean
          ministry_id: string
          person_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_leader?: boolean
          ministry_id?: string
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ministry_members_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_members_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_members_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          active: boolean
          announcements_seen_at: string | null
          created_at: string
          email: string | null
          email_prefs: Json
          id: string
          invited_at: string | null
          last_digest_at: string | null
          name: string
          notes: string | null
          phone: string | null
          photo_path: string | null
          role: Database["public"]["Enums"]["app_role"]
          theme: string
          user_id: string | null
        }
        Insert: {
          active?: boolean
          announcements_seen_at?: string | null
          created_at?: string
          email?: string | null
          email_prefs?: Json
          id?: string
          invited_at?: string | null
          last_digest_at?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          photo_path?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          theme?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          announcements_seen_at?: string | null
          created_at?: string
          email?: string | null
          email_prefs?: Json
          id?: string
          invited_at?: string | null
          last_digest_at?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          photo_path?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          theme?: string
          user_id?: string | null
        }
        Relationships: []
      }
      person_positions: {
        Row: {
          created_at: string
          id: string
          person_id: string
          position_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          person_id: string
          position_id: string
        }
        Update: {
          created_at?: string
          id?: string
          person_id?: string
          position_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_positions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_positions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_positions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          created_at: string
          id: string
          is_sermon: boolean
          ministry_id: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_sermon?: boolean
          ministry_id: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_sermon?: boolean
          ministry_id?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "positions_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
        ]
      }
      program_item_songs: {
        Row: {
          created_at: string
          free_title: string | null
          id: string
          key: string | null
          notes: string | null
          position: number
          program_item_id: string
          song_id: string | null
        }
        Insert: {
          created_at?: string
          free_title?: string | null
          id?: string
          key?: string | null
          notes?: string | null
          position: number
          program_item_id: string
          song_id?: string | null
        }
        Update: {
          created_at?: string
          free_title?: string | null
          id?: string
          key?: string | null
          notes?: string | null
          position?: number
          program_item_id?: string
          song_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "program_item_songs_program_item_id_fkey"
            columns: ["program_item_id"]
            isOneToOne: false
            referencedRelation: "program_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_item_songs_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      program_item_types: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      program_items: {
        Row: {
          created_at: string
          description: string | null
          ends_at: string | null
          event_id: string
          id: string
          needed_position_id: string | null
          needs_song: boolean
          position: number
          starts_at: string
          title: string
          type_id: string | null
          visibility: Database["public"]["Enums"]["visibility_level"]
        }
        Insert: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_id: string
          id?: string
          needed_position_id?: string | null
          needs_song?: boolean
          position: number
          starts_at: string
          title: string
          type_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Update: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_id?: string
          id?: string
          needed_position_id?: string | null
          needs_song?: boolean
          position?: number
          starts_at?: string
          title?: string
          type_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Relationships: [
          {
            foreignKeyName: "program_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "event_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_items_needed_position_id_fkey"
            columns: ["needed_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_items_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "program_item_types"
            referencedColumns: ["id"]
          },
        ]
      }
      program_template_items: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number | null
          id: string
          needed_position_id: string | null
          needs_song: boolean
          offset_minutes: number
          position: number
          template_id: string
          title: string
          type_id: string | null
          visibility: Database["public"]["Enums"]["visibility_level"]
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          needed_position_id?: string | null
          needs_song?: boolean
          offset_minutes: number
          position: number
          template_id: string
          title: string
          type_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          needed_position_id?: string | null
          needs_song?: boolean
          offset_minutes?: number
          position?: number
          template_id?: string
          title?: string
          type_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Relationships: [
          {
            foreignKeyName: "program_template_items_needed_position_id_fkey"
            columns: ["needed_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "program_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_template_items_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "program_item_types"
            referencedColumns: ["id"]
          },
        ]
      }
      program_templates: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      songs: {
        Row: {
          archived_at: string | null
          artist: string | null
          created_at: string
          default_key: string | null
          hymnal_number: number | null
          id: string
          links: Json
          notes: string | null
          title: string
        }
        Insert: {
          archived_at?: string | null
          artist?: string | null
          created_at?: string
          default_key?: string | null
          hymnal_number?: number | null
          id?: string
          links?: Json
          notes?: string | null
          title: string
        }
        Update: {
          archived_at?: string | null
          artist?: string | null
          created_at?: string
          default_key?: string | null
          hymnal_number?: number | null
          id?: string
          links?: Json
          notes?: string | null
          title?: string
        }
        Relationships: []
      }
      unavailability: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          note: string | null
          person_id: string
          starts_on: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          note?: string | null
          person_id: string
          starts_on: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          note?: string | null
          person_id?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "unavailability_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unavailability_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
      worship_formats: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      worship_groups: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
    }
    Views: {
      event_slots: {
        Row: {
          ends_at: string | null
          id: string | null
          location_id: string | null
          starts_at: string | null
        }
        Insert: {
          ends_at?: string | null
          id?: string | null
          location_id?: string | null
          starts_at?: string | null
        }
        Update: {
          ends_at?: string | null
          id?: string | null
          location_id?: string | null
          starts_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      people_public: {
        Row: {
          id: string | null
          name: string | null
          photo_path: string | null
        }
        Insert: {
          id?: string | null
          name?: string | null
          photo_path?: string | null
        }
        Update: {
          id?: string | null
          name?: string | null
          photo_path?: string | null
        }
        Relationships: []
      }
      unavailability_dates: {
        Row: {
          ends_on: string | null
          id: string | null
          person_id: string | null
          starts_on: string | null
        }
        Insert: {
          ends_on?: string | null
          id?: string | null
          person_id?: string | null
          starts_on?: string | null
        }
        Update: {
          ends_on?: string | null
          id?: string | null
          person_id?: string | null
          starts_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unavailability_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unavailability_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      announcement_targets_me: { Args: { a: string }; Returns: boolean }
      announcement_visible: {
        Args: {
          a: string
          aud: Database["public"]["Enums"]["audience"]
          expires: string
          hidden: string
          published: string
        }
        Returns: boolean
      }
      apply_template_to_untouched: {
        Args: { schedule: string }
        Returns: {
          skipped: number
          updated: number
        }[]
      }
      assignments_on_day: {
        Args: { day: string }
        Returns: {
          ends_at: string
          event_id: string
          event_status: Database["public"]["Enums"]["event_status"]
          ministry_name: string
          ministry_sort_order: number
          person_id: string
          position_id: string
          position_name: string
          position_sort_order: number
          starts_at: string
          status: Database["public"]["Enums"]["assignment_status"]
        }[]
      }
      attachment_event: {
        Args: { ev: string; item: string; use: string }
        Returns: string
      }
      attachment_item: { Args: { item: string; use: string }; Returns: string }
      attachment_visible: {
        Args: {
          ev: string
          item: string
          song: string
          use: string
          vis: Database["public"]["Enums"]["visibility_level"]
        }
        Returns: boolean
      }
      belongs_to_ministry: { Args: { m: string }; Returns: boolean }
      biggest_attachments: {
        Args: { n?: number }
        Returns: {
          event_id: string
          event_starts_at: string
          event_title: string
          id: string
          label: string
          mime_type: string
          parent: string
          parent_title: string
          size_bytes: number
          song_id: string
        }[]
      }
      can_attach_to: {
        Args: { ev: string; item: string; song: string; use: string }
        Returns: boolean
      }
      can_edit_event: { Args: { e: string }; Returns: boolean }
      can_edit_ministry: { Args: { m: string }; Returns: boolean }
      can_edit_people: { Args: never; Returns: boolean }
      can_edit_sermon: { Args: never; Returns: boolean }
      can_edit_worship: { Args: never; Returns: boolean }
      can_invite: { Args: { p: string }; Returns: boolean }
      can_post_announcement: { Args: never; Returns: boolean }
      can_view_announcement: { Args: { a: string }; Returns: boolean }
      can_view_attachment: { Args: { a: string }; Returns: boolean }
      can_view_event: { Args: { e: string }; Returns: boolean }
      can_view_item: { Args: { i: string }; Returns: boolean }
      can_view_program: { Args: { e: string }; Returns: boolean }
      copy_schedule_template: {
        Args: { event_ids: string[] }
        Returns: undefined
      }
      create_events: {
        Args: { guest_ids?: string[]; new_events: Json }
        Returns: string[]
      }
      current_person_id: { Args: never; Returns: string }
      delete_events: { Args: { ids: string[] }; Returns: undefined }
      email_recipients: {
        Args: never
        Returns: {
          email: string
          email_prefs: Json
          last_digest_at: string
          last_sign_in_at: string
          name: string
          person_id: string
        }[]
      }
      ensure_fixed_events: { Args: { until?: string }; Returns: number }
      event_change_info: {
        Args: {
          ev: Database["public"]["Tables"]["events"]["Row"]
          old_ev: Database["public"]["Tables"]["events"]["Row"]
        }
        Returns: Json
      }
      event_visible: {
        Args: {
          e: string
          ministry: string
          organizer: string
          v: Database["public"]["Enums"]["visibility_level"]
        }
        Returns: boolean
      }
      has_answered_assignments: { Args: { e: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_assigned_to: { Args: { e: string }; Returns: boolean }
      is_guest_of: { Args: { e: string }; Returns: boolean }
      is_leader: { Args: never; Returns: boolean }
      is_leader_of: { Args: { m: string }; Returns: boolean }
      is_member: { Args: never; Returns: boolean }
      is_secretary: { Args: never; Returns: boolean }
      people_access: {
        Args: never
        Returns: {
          last_sign_in_at: string
          person_id: string
        }[]
      }
      position_label: { Args: { pos: string }; Returns: string }
      public_attachments: {
        Args: { e: string }
        Returns: {
          id: string
          kind: Database["public"]["Enums"]["attachment_kind"]
          label: string
          mime_type: string
          program_item_id: string
          program_item_song_id: string
        }[]
      }
      public_event: {
        Args: { e: string }
        Returns: {
          cancel_reason: string
          ends_at: string
          id: string
          is_worship: boolean
          location_id: string
          location_name: string
          message_theme: string
          preachers: string[]
          published: boolean
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          title: string
          worship_format: string
          worship_group: string
        }[]
      }
      public_events: {
        Args: { from_at: string; to_at: string }
        Returns: {
          cancel_reason: string
          ends_at: string
          id: string
          is_worship: boolean
          location_id: string
          location_name: string
          message_theme: string
          preachers: string[]
          published: boolean
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          title: string
          worship_format: string
          worship_group: string
        }[]
      }
      public_program: {
        Args: { e: string }
        Returns: {
          ends_at: string
          id: string
          position: number
          songs: Json
          starts_at: string
          title: string
        }[]
      }
      public_slots: {
        Args: { from_at: string; to_at: string }
        Returns: {
          ends_at: string
          location_id: string
          location_name: string
          starts_at: string
        }[]
      }
      remove_from_ministry: {
        Args: { ministry: string; person: string }
        Returns: undefined
      }
      search_songs: {
        Args: { archived?: boolean; q?: string }
        Returns: {
          archived_at: string
          artist: string
          default_key: string
          hymnal_number: number
          id: string
          last_sung_at: string
          links: Json
          notes: string
          times_sung: number
          title: string
        }[]
      }
      set_program_order: {
        Args: { e: string; ids: string[] }
        Returns: undefined
      }
      set_song_order: {
        Args: { ids: string[]; item: string }
        Returns: undefined
      }
      set_template_order: {
        Args: { ids: string[]; template: string }
        Returns: undefined
      }
      storage_usage: {
        Args: never
        Returns: {
          bucket: string
          bytes: number
          files: number
        }[]
      }
      update_events: {
        Args: {
          changes: Json
          guest_event_ids?: string[]
          guest_ids?: string[]
        }
        Returns: undefined
      }
      visibility_allows: {
        Args: { e: string; v: Database["public"]["Enums"]["visibility_level"] }
        Returns: boolean
      }
      write_deleted_announcement: {
        Args: { ev: Database["public"]["Tables"]["events"]["Row"] }
        Returns: undefined
      }
      write_event_announcement: {
        Args: {
          ev: Database["public"]["Tables"]["events"]["Row"]
          kind: Database["public"]["Enums"]["system_kind"]
          old_ev: Database["public"]["Tables"]["events"]["Row"]
        }
        Returns: undefined
      }
    }
    Enums: {
      announcement_source: "manual" | "system"
      app_role: "admin" | "member" | "secretary"
      assignment_status: "pending" | "confirmed" | "declined"
      attachment_kind: "file" | "link"
      audience: "public" | "members" | "targeted"
      email_kind:
        | "digest"
        | "reminder"
        | "urgent"
        | "announcement"
        | "leader_summary"
        | "test"
      email_status: "pending" | "sent" | "failed" | "skipped"
      event_status: "scheduled" | "cancelled"
      ministry_area: "worship" | "media"
      system_kind:
        | "cancelled"
        | "reactivated"
        | "rescheduled"
        | "moved"
        | "deleted"
      visibility_level: "public" | "members" | "team" | "ministry"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      announcement_source: ["manual", "system"],
      app_role: ["admin", "member", "secretary"],
      assignment_status: ["pending", "confirmed", "declined"],
      attachment_kind: ["file", "link"],
      audience: ["public", "members", "targeted"],
      email_kind: [
        "digest",
        "reminder",
        "urgent",
        "announcement",
        "leader_summary",
        "test",
      ],
      email_status: ["pending", "sent", "failed", "skipped"],
      event_status: ["scheduled", "cancelled"],
      ministry_area: ["worship", "media"],
      system_kind: [
        "cancelled",
        "reactivated",
        "rescheduled",
        "moved",
        "deleted",
      ],
      visibility_level: ["public", "members", "team", "ministry"],
    },
  },
} as const
