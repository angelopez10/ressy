/**
 * Tipos de la base de datos de Ressy.
 *
 * ⚠️ ESTE ARCHIVO ESTÁ ESCRITO A MANO, no generado.
 *
 * Lo correcto es generarlo desde el esquema real:
 *
 *   pnpm db:types          # contra la DB local (necesita Docker)
 *   pnpm db:types:remote   # contra el proyecto enlazado
 *
 * Se escribió a mano porque esta sesión no tuvo una DB contra la cual correr
 * las migraciones. En cuanto tengas una, REGENÉRALO y borra esta nota: la
 * versión generada trae además el bloque `Relationships`, que es lo que permite
 * tipar los joins anidados (`.select('*, services(*)')`). Aquí van vacíos, así
 * que esos joins no tendrán tipos.
 *
 * Convención (CLAUDE.md §4): snake_case aquí porque es el reflejo literal de la
 * DB. El mapeo a camelCase vive en ./mappers.ts y no debe hacerse en la UI.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      businesses: {
        Row: {
          id: string;
          slug: string;
          name: string;
          category: string | null;
          timezone: string;
          currency: string;
          booking_locale: string;
          logo_url: string | null;
          accent_color: string | null;
          address: string | null;
          is_published: boolean;
          /** Suspensión por el equipo de Ressy. Al suspender se apaga is_published. */
          suspended_at: string | null;
          suspended_reason: string | null;
          published_before_suspend: boolean | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          category?: string | null;
          timezone: string;
          currency: string;
          booking_locale?: string;
          logo_url?: string | null;
          accent_color?: string | null;
          address?: string | null;
          is_published?: boolean;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          published_before_suspend?: boolean | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['businesses']['Insert']>;
        Relationships: [];
      };

      business_members: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          role: Database['public']['Enums']['business_role'];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          role?: Database['public']['Enums']['business_role'];
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['business_members']['Insert']>;
        Relationships: [];
      };

      reserved_slugs: {
        Row: { slug: string; reason: string | null };
        Insert: { slug: string; reason?: string | null };
        Update: Partial<{ slug: string; reason: string | null }>;
        Relationships: [];
      };

      staff_members: {
        Row: {
          id: string;
          business_id: string;
          user_id: string | null;
          name: string;
          role: string | null;
          avatar_url: string | null;
          can_view_all_bookings: boolean;
          is_active: boolean;
          sort_order: number;
          /** Sucursal donde atiende. NULL = sede principal. */
          location_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id?: string | null;
          name: string;
          role?: string | null;
          avatar_url?: string | null;
          can_view_all_bookings?: boolean;
          is_active?: boolean;
          sort_order?: number;
          location_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['staff_members']['Insert']>;
        Relationships: [];
      };

      business_hours: {
        Row: {
          id: string;
          business_id: string;
          /** ISO-8601: 1=lunes … 7=domingo */
          weekday: number;
          /** Hora LOCAL del negocio ('HH:MM:SS'). Nunca UTC. */
          open_time: string;
          close_time: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          weekday: number;
          open_time: string;
          close_time: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['business_hours']['Insert']>;
        Relationships: [];
      };

      staff_schedules: {
        Row: {
          id: string;
          business_id: string;
          staff_member_id: string;
          /** ISO-8601: 1=lunes … 7=domingo */
          weekday: number;
          /** Hora LOCAL del negocio ('HH:MM:SS'). Nunca UTC (CLAUDE.md §3, DST). */
          start_time: string;
          end_time: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          staff_member_id: string;
          weekday: number;
          start_time: string;
          end_time: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['staff_schedules']['Insert']>;
        Relationships: [];
      };

      schedule_overrides: {
        Row: {
          id: string;
          business_id: string;
          /** NULL = aplica a todo el negocio. */
          staff_member_id: string | null;
          kind: Database['public']['Enums']['override_kind'];
          /** UTC (ISO 8601). */
          starts_at: string;
          ends_at: string;
          reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          staff_member_id?: string | null;
          kind?: Database['public']['Enums']['override_kind'];
          starts_at: string;
          ends_at: string;
          reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['schedule_overrides']['Insert']>;
        Relationships: [];
      };

      services: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          description: string | null;
          duration_min: number;
          /** Integer en la unidad menor de businesses.currency. */
          price_amount: number;
          buffer_before_min: number;
          buffer_after_min: number;
          is_active: boolean;
          sort_order: number;
          /** Anticipo por servicio: 'inherit' usa el default del negocio (migración 14). */
          deposit_override: 'inherit' | 'none' | 'percent' | 'fixed';
          deposit_percent: number | null;
          deposit_amount: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          description?: string | null;
          duration_min: number;
          price_amount: number;
          buffer_before_min?: number;
          buffer_after_min?: number;
          is_active?: boolean;
          sort_order?: number;
          deposit_override?: 'inherit' | 'none' | 'percent' | 'fixed';
          deposit_percent?: number | null;
          deposit_amount?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['services']['Insert']>;
        Relationships: [];
      };

      service_staff: {
        Row: {
          business_id: string;
          service_id: string;
          staff_member_id: string;
          created_at: string;
        };
        Insert: {
          business_id: string;
          service_id: string;
          staff_member_id: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['service_staff']['Insert']>;
        Relationships: [];
      };

      customers: {
        Row: {
          id: string;
          business_id: string;
          full_name: string;
          email: string | null;
          phone: string | null;
          /** PII interna: nunca exponer a anon ni loguear (CLAUDE.md §9). */
          notes: string | null;
          tags: string[];
          locale: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          notes?: string | null;
          tags?: string[];
          locale?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['customers']['Insert']>;
        Relationships: [];
      };

      bookings: {
        Row: {
          id: string;
          business_id: string;
          service_id: string;
          staff_member_id: string;
          customer_id: string;
          /** UTC (ISO 8601). Renderizar en businesses.timezone. */
          starts_at: string;
          ends_at: string;
          status: Database['public']['Enums']['booking_status'];
          source: Database['public']['Enums']['booking_source'];
          notes: string | null;
          internal_notes: string | null;
          /** Snapshot al reservar: no sigue a services.price_amount. */
          price_amount: number;
          currency: string;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          rescheduled_from_booking_id: string | null;
          /** Secreto por reserva para gestión sin login (migración 07). */
          management_token: string;
          /** UTC. Vencimiento del hold en pending_payment mientras paga (migración 14). */
          payment_expires_at: string | null;
          /** Evento espejo en Google Calendar del profesional. NULL = no sincronizada. */
          google_event_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          service_id: string;
          staff_member_id: string;
          customer_id: string;
          starts_at: string;
          ends_at: string;
          status?: Database['public']['Enums']['booking_status'];
          source?: Database['public']['Enums']['booking_source'];
          notes?: string | null;
          internal_notes?: string | null;
          price_amount: number;
          currency: string;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          rescheduled_from_booking_id?: string | null;
          management_token?: string;
          payment_expires_at?: string | null;
          google_event_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['bookings']['Insert']>;
        Relationships: [];
      };

      booking_payments: {
        Row: {
          id: string;
          business_id: string;
          booking_id: string;
          kind: Database['public']['Enums']['payment_kind'];
          amount: number;
          currency: string;
          provider: Database['public']['Enums']['payment_provider'];
          status: Database['public']['Enums']['payment_status'];
          external_id: string | null;
          external_payload: Json | null;
          method: string | null;
          receipt_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          booking_id: string;
          kind?: Database['public']['Enums']['payment_kind'];
          amount: number;
          currency: string;
          provider: Database['public']['Enums']['payment_provider'];
          status?: Database['public']['Enums']['payment_status'];
          external_id?: string | null;
          external_payload?: Json | null;
          method?: string | null;
          receipt_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['booking_payments']['Insert']>;
        Relationships: [];
      };

      mp_oauth_accounts: {
        Row: {
          business_id: string;
          mp_user_id: string;
          access_token_enc: string;
          refresh_token_enc: string;
          public_key: string | null;
          scope: string | null;
          live_mode: boolean;
          status: 'connected' | 'disconnected' | 'error';
          expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          mp_user_id: string;
          access_token_enc: string;
          refresh_token_enc: string;
          public_key?: string | null;
          scope?: string | null;
          live_mode?: boolean;
          status?: 'connected' | 'disconnected' | 'error';
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['mp_oauth_accounts']['Insert']>;
        Relationships: [];
      };

      payment_webhook_events: {
        Row: {
          provider: Database['public']['Enums']['payment_provider'];
          event_id: string;
          received_at: string;
        };
        Insert: {
          provider: Database['public']['Enums']['payment_provider'];
          event_id: string;
          received_at?: string;
        };
        Update: Partial<Database['public']['Tables']['payment_webhook_events']['Insert']>;
        Relationships: [];
      };

      business_policies: {
        Row: {
          business_id: string;
          min_lead_time_min: number;
          max_advance_days: number;
          cancellation_window_hours: number;
          deposit_type: Database['public']['Enums']['deposit_type'];
          deposit_percent: number | null;
          deposit_amount: number | null;
          no_show_fee_amount: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          min_lead_time_min?: number;
          max_advance_days?: number;
          cancellation_window_hours?: number;
          deposit_type?: Database['public']['Enums']['deposit_type'];
          deposit_percent?: number | null;
          deposit_amount?: number | null;
          no_show_fee_amount?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['business_policies']['Insert']>;
        Relationships: [];
      };

      google_calendar_accounts: {
        Row: {
          staff_member_id: string;
          business_id: string;
          google_sub: string;
          email: string | null;
          calendar_id: string;
          access_token_enc: string;
          refresh_token_enc: string;
          scope: string | null;
          status: string;
          write_enabled: boolean;
          expires_at: string | null;
          last_sync_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          staff_member_id: string;
          business_id: string;
          google_sub: string;
          email?: string | null;
          calendar_id?: string;
          access_token_enc: string;
          refresh_token_enc: string;
          scope?: string | null;
          status?: string;
          write_enabled?: boolean;
          expires_at?: string | null;
          last_sync_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['google_calendar_accounts']['Insert']>;
        Relationships: [];
      };
      api_keys: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          key_hash: string;
          key_prefix: string;
          last_used_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          key_hash: string;
          key_prefix: string;
          last_used_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['api_keys']['Insert']>;
        Relationships: [];
      };

      webhook_endpoints: {
        Row: {
          id: string;
          business_id: string;
          url: string;
          secret_enc: string;
          events: string[];
          is_active: boolean;
          last_error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          url: string;
          secret_enc: string;
          events?: string[];
          is_active?: boolean;
          last_error?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['webhook_endpoints']['Insert']>;
        Relationships: [];
      };

      locations: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          address: string | null;
          phone: string | null;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          address?: string | null;
          phone?: string | null;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['locations']['Insert']>;
        Relationships: [];
      };

      subscriptions: {
        Row: {
          business_id: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          billing_provider: Database['public']['Enums']['payment_provider'] | null;
          mp_preapproval_id: string | null;
          mp_payer_id: string | null;
          paddle_subscription_id: string | null;
          paddle_customer_id: string | null;
          tier: Database['public']['Enums']['subscription_tier'];
          status: Database['public']['Enums']['subscription_status'];
          is_trial: boolean;
          trial_ends_at: string | null;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          extra_seats: number;
          billing_cycle: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          billing_provider?: Database['public']['Enums']['payment_provider'] | null;
          mp_preapproval_id?: string | null;
          mp_payer_id?: string | null;
          paddle_subscription_id?: string | null;
          paddle_customer_id?: string | null;
          tier?: Database['public']['Enums']['subscription_tier'];
          status?: Database['public']['Enums']['subscription_status'];
          is_trial?: boolean;
          trial_ends_at?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          extra_seats?: number;
          billing_cycle?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['subscriptions']['Insert']>;
        Relationships: [];
      };

      notifications: {
        Row: {
          id: string;
          business_id: string;
          booking_id: string | null;
          type: Database['public']['Enums']['notification_type'];
          channel: Database['public']['Enums']['notification_channel'];
          status: Database['public']['Enums']['notification_status'];
          recipient: string | null;
          dedup_key: string;
          external_id: string | null;
          error: string | null;
          created_at: string;
          sent_at: string | null;
        };
        Insert: {
          id?: string;
          business_id: string;
          booking_id?: string | null;
          type: Database['public']['Enums']['notification_type'];
          channel: Database['public']['Enums']['notification_channel'];
          status?: Database['public']['Enums']['notification_status'];
          recipient?: string | null;
          dedup_key: string;
          external_id?: string | null;
          error?: string | null;
          created_at?: string;
          sent_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['notifications']['Insert']>;
        Relationships: [];
      };

      notification_settings: {
        Row: {
          business_id: string;
          confirmation_enabled: boolean;
          reminder_1_enabled: boolean;
          reminder_1_hours: number;
          reminder_2_enabled: boolean;
          reminder_2_hours: number;
          rescheduled_enabled: boolean;
          cancelled_enabled: boolean;
          business_new_booking_enabled: boolean;
          business_cancellation_enabled: boolean;
          daily_summary_enabled: boolean;
          daily_summary_hour: number;
          whatsapp_enabled: boolean;
          custom_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          confirmation_enabled?: boolean;
          reminder_1_enabled?: boolean;
          reminder_1_hours?: number;
          reminder_2_enabled?: boolean;
          reminder_2_hours?: number;
          rescheduled_enabled?: boolean;
          cancelled_enabled?: boolean;
          business_new_booking_enabled?: boolean;
          business_cancellation_enabled?: boolean;
          daily_summary_enabled?: boolean;
          daily_summary_hour?: number;
          whatsapp_enabled?: boolean;
          custom_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['notification_settings']['Insert']>;
        Relationships: [];
      };

      notification_usage: {
        Row: {
          business_id: string;
          period: string;
          channel: Database['public']['Enums']['notification_channel'];
          count: number;
        };
        Insert: {
          business_id: string;
          period: string;
          channel: Database['public']['Enums']['notification_channel'];
          count?: number;
        };
        Update: Partial<Database['public']['Tables']['notification_usage']['Insert']>;
        Relationships: [];
      };

      // ---------------------------------------------------------------------
      // Super Admin — todas con RLS deny-all: solo alcanzables con service role
      // y detrás del guard de `lib/admin/guard.ts`.
      // ---------------------------------------------------------------------

      ressy_admins: {
        Row: {
          user_id: string;
          email: string;
          name: string | null;
          role: 'owner' | 'support';
          granted_by: string | null;
          granted_at: string;
          revoked_at: string | null;
        };
        Insert: {
          user_id: string;
          email: string;
          name?: string | null;
          role?: 'owner' | 'support';
          granted_by?: string | null;
          granted_at?: string;
          revoked_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['ressy_admins']['Insert']>;
        Relationships: [];
      };

      admin_otp_challenges: {
        Row: {
          id: string;
          user_id: string;
          code_hash: string;
          attempts: number;
          expires_at: string;
          consumed_at: string | null;
          ip: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          code_hash: string;
          attempts?: number;
          expires_at: string;
          consumed_at?: string | null;
          ip?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['admin_otp_challenges']['Insert']>;
        Relationships: [];
      };

      admin_sessions: {
        Row: {
          id: string;
          user_id: string;
          method: 'email_otp' | 'totp';
          verified_at: string;
          expires_at: string;
          revoked_at: string | null;
          ip: string | null;
          user_agent: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          method?: 'email_otp' | 'totp';
          verified_at?: string;
          expires_at: string;
          revoked_at?: string | null;
          ip?: string | null;
          user_agent?: string | null;
        };
        Update: Partial<Database['public']['Tables']['admin_sessions']['Insert']>;
        Relationships: [];
      };

      admin_impersonations: {
        Row: {
          id: string;
          admin_user_id: string;
          business_id: string;
          reason: string | null;
          started_at: string;
          expires_at: string;
          ended_at: string | null;
          ip: string | null;
          user_agent: string | null;
        };
        Insert: {
          id?: string;
          admin_user_id: string;
          business_id: string;
          reason?: string | null;
          started_at?: string;
          expires_at: string;
          ended_at?: string | null;
          ip?: string | null;
          user_agent?: string | null;
        };
        Update: Partial<Database['public']['Tables']['admin_impersonations']['Insert']>;
        Relationships: [];
      };

      /** Append-only: un trigger bloquea UPDATE/DELETE incluso para service role. */
      admin_audit_log: {
        Row: {
          id: string;
          admin_user_id: string | null;
          admin_email: string;
          action: string;
          business_id: string | null;
          business_name: string | null;
          payload: Json;
          ip: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          admin_email: string;
          action: string;
          business_id?: string | null;
          business_name?: string | null;
          payload?: Json;
          ip?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };

      mrr_daily_snapshots: {
        Row: {
          day: string;
          mrr_usd_cents: number;
          mrr_clp_cents: number;
          mrr_total_usd_cents: number;
          usd_per_clp: number | null;
          active_businesses: number;
          paying_businesses: number;
          trialing_businesses: number;
          by_tier: Json;
          created_at: string;
        };
        Insert: {
          day: string;
          mrr_usd_cents?: number;
          mrr_clp_cents?: number;
          mrr_total_usd_cents?: number;
          usd_per_clp?: number | null;
          active_businesses?: number;
          paying_businesses?: number;
          trialing_businesses?: number;
          by_tier?: Json;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['mrr_daily_snapshots']['Insert']>;
        Relationships: [];
      };
    };

    Views: {
      /** Única superficie por la que `anon` conoce la ocupación. Sin datos de cliente. */
      public_busy_slots: {
        Row: {
          business_id: string | null;
          staff_member_id: string | null;
          starts_at: string | null;
          ends_at: string | null;
        };
        Relationships: [];
      };
    };

    Functions: {
      is_business_member: { Args: { target_business_id: string }; Returns: boolean };
      is_business_admin: { Args: { target_business_id: string }; Returns: boolean };
      is_published_business: { Args: { target_business_id: string }; Returns: boolean };
      current_staff_member_id: { Args: { target_business_id: string }; Returns: string | null };
      can_view_all_bookings: { Args: { target_business_id: string }; Returns: boolean };

      // Onboarding (migración 08): crea negocio + owner member + owner staff + free sub.
      create_business: {
        Args: {
          p_name: string;
          p_category: string;
          p_timezone: string;
          p_currency: string;
          p_booking_locale: string;
          p_owner_name: string;
        };
        Returns: string;
      };
      is_slug_available: {
        Args: { p_slug: string; p_exclude_business?: string | null };
        Returns: boolean;
      };

      // Guest checkout y gestión sin login (migración 07). Todas SECURITY DEFINER.
      create_public_booking: {
        Args: {
          p_business_id: string;
          p_service_id: string;
          p_staff_member_id: string;
          p_starts_at: string;
          p_customer_name: string;
          p_customer_email: string | null;
          p_customer_phone: string | null;
          p_customer_locale: string;
          p_note: string | null;
          p_source: Database['public']['Enums']['booking_source'];
        };
        Returns: {
          booking_id: string;
          management_token: string;
          status: Database['public']['Enums']['booking_status'];
        }[];
      };
      cancel_public_booking: {
        Args: { p_token: string; p_reason: string };
        Returns: Database['public']['Enums']['booking_status'];
      };
      reschedule_public_booking: {
        Args: { p_token: string; p_new_starts_at: string; p_new_staff_member_id: string };
        Returns: Database['public']['Enums']['booking_status'];
      };
      get_public_booking: {
        Args: { p_token: string };
        Returns: {
          status: Database['public']['Enums']['booking_status'];
          starts_at: string;
          ends_at: string;
          business_id: string;
          service_id: string;
          service_name: string;
          service_duration_min: number;
          staff_member_id: string;
          staff_name: string;
          business_name: string;
          business_slug: string;
          timezone: string;
          currency: string;
          price_amount: number;
          cancellation_window_hours: number | null;
          customer_name: string;
        }[];
      };

      // Operaciones del dashboard (migración 09). Todas SECURITY DEFINER.
      can_write_booking_for: {
        Args: { p_business_id: string; p_staff_member_id: string };
        Returns: boolean;
      };
      booking_apply_business_transition: {
        Args: {
          p_booking_id: string;
          p_target: Database['public']['Enums']['booking_status'];
          p_reason?: string | null;
        };
        Returns: Database['public']['Enums']['booking_status'];
      };
      create_manual_booking: {
        Args: {
          p_business_id: string;
          p_service_id: string;
          p_staff_member_id: string;
          p_starts_at: string;
          p_customer_id?: string | null;
          p_customer_name?: string | null;
          p_customer_email?: string | null;
          p_customer_phone?: string | null;
          p_note?: string | null;
        };
        Returns: {
          booking_id: string;
          status: Database['public']['Enums']['booking_status'];
        }[];
      };
      reschedule_business_booking: {
        Args: {
          p_booking_id: string;
          p_new_starts_at: string;
          p_new_staff_member_id: string;
        };
        Returns: Database['public']['Enums']['booking_status'];
      };
      create_schedule_override: {
        Args: {
          p_business_id: string;
          p_staff_member_id: string | null;
          p_kind: Database['public']['Enums']['override_kind'];
          p_starts_at: string;
          p_ends_at: string;
          p_reason?: string | null;
        };
        Returns: string;
      };

      // Gestión de equipo (migración 10).
      staff_limit_for_tier: {
        Args: { p_tier: Database['public']['Enums']['subscription_tier'] };
        Returns: number;
      };
      business_for_api_key: {
        Args: { p_key_hash: string };
        Returns: string | null;
      };
      touch_api_key: {
        Args: { p_key_hash: string };
        Returns: undefined;
      };
      public_locations: {
        Args: { p_business_id: string };
        Returns: { id: string; name: string; address: string | null; phone: string | null }[];
      };
      staff_limit_for_business: {
        Args: { p_business_id: string };
        Returns: number;
      };
      create_staff_member: {
        Args: {
          p_business_id: string;
          p_name: string;
          p_role?: string | null;
          p_can_view_all?: boolean;
          p_service_ids?: string[];
        };
        Returns: string;
      };
      set_staff_permissions: {
        Args: { p_staff_member_id: string; p_can_view_all: boolean };
        Returns: undefined;
      };

      booking_id_for_token: {
        Args: { p_token: string };
        Returns: string | null;
      };

      // Notificaciones (migración 11).
      increment_notification_usage: {
        Args: {
          p_business_id: string;
          p_period: string;
          p_channel: Database['public']['Enums']['notification_channel'];
        };
        Returns: undefined;
      };

      // Planes / tope de reservas / trial (migración 13).
      bookings_limit_for_tier: {
        Args: { p_tier: Database['public']['Enums']['subscription_tier'] };
        Returns: number | null;
      };
      bookings_used_this_month: {
        Args: { p_business_id: string };
        Returns: number;
      };
      assert_within_booking_quota: {
        Args: { p_business_id: string };
        Returns: undefined;
      };
      business_accepting_bookings: {
        Args: { p_business_id: string };
        Returns: boolean;
      };
      business_shows_branding: {
        Args: { p_business_id: string };
        Returns: boolean;
      };
      trial_expire_downgrade: {
        Args: Record<string, never>;
        Returns: number;
      };
      subscription_apply_paddle_event: {
        Args: {
          p_business_id: string;
          p_tier: Database['public']['Enums']['subscription_tier'];
          p_status: Database['public']['Enums']['subscription_status'];
          p_subscription_id: string;
          p_customer_id: string | null;
          p_current_period_end: string | null;
          p_cancel_at_period_end: boolean;
          p_billing_cycle: string;
          p_extra_seats: number;
        };
        Returns: boolean;
      };
      subscription_expire_downgrade: {
        Args: Record<string, never>;
        Returns: number;
      };

      // Anticipos (migración 14).
      service_deposit: {
        Args: { p_business_id: string; p_service_id: string };
        Returns: number;
      };
      booking_confirm_payment: {
        Args: {
          p_booking_id: string;
          p_external_id: string;
          p_amount: number;
          p_currency: string;
          p_method: string | null;
          p_payload?: Json | null;
        };
        Returns: boolean;
      };
      booking_fail_payment: {
        Args: { p_booking_id: string };
        Returns: boolean;
      };
      expire_pending_payments: {
        Args: Record<string, never>;
        Returns: number;
      };
      record_payment_refund: {
        Args: {
          p_business_id: string;
          p_external_id: string;
          p_status: Database['public']['Enums']['payment_status'];
        };
        Returns: undefined;
      };

      // ---------------------------------------------------------------------
      // Super Admin — SECURITY DEFINER, grant EXCLUSIVO a service_role.
      // Llamarlas fuera del contexto verificado de admin es un agujero: van
      // siempre detrás de `requireAdmin()` (lib/admin/guard.ts).
      // ---------------------------------------------------------------------

      admin_log: {
        Args: {
          p_admin_user_id: string;
          p_admin_email: string;
          p_action: string;
          p_business_id?: string | null;
          p_payload?: Json;
          p_ip?: string | null;
          p_user_agent?: string | null;
        };
        Returns: string;
      };

      admin_businesses_page: {
        Args: {
          p_prices: Json;
          p_search?: string | null;
          p_plan?: string | null;
          p_status?: string | null;
          p_currency?: string | null;
          p_health?: string | null;
          p_trial_ending?: boolean;
          p_sort?: string;
          p_dir?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          slug: string;
          name: string;
          currency: string;
          timezone: string;
          tier: string;
          status: string;
          is_trial: boolean;
          trial_ends_at: string | null;
          suspended_at: string | null;
          is_published: boolean;
          created_at: string;
          last_activity: string;
          bookings_count: number;
          mrr_amount: number;
          health: string;
          state: string;
          total_count: number;
        }[];
      };

      admin_overview_stats: {
        Args: { p_prices: Json; p_from: string; p_to: string };
        Returns: Json;
      };

      admin_business_detail: { Args: { p_business_id: string }; Returns: Json };

      admin_platform_alerts: { Args: Record<string, never>; Returns: Json };

      admin_recent_activity: { Args: { p_limit?: number }; Returns: Json };

      admin_extend_trial: {
        Args: {
          p_business_id: string;
          p_days: number;
          p_admin_user_id: string;
          p_admin_email: string;
          p_ip?: string | null;
          p_user_agent?: string | null;
        };
        Returns: string;
      };

      admin_change_plan: {
        Args: {
          p_business_id: string;
          p_tier: Database['public']['Enums']['subscription_tier'];
          p_reason: string;
          p_admin_user_id: string;
          p_admin_email: string;
          p_ip?: string | null;
          p_user_agent?: string | null;
        };
        Returns: undefined;
      };

      admin_set_suspended: {
        Args: {
          p_business_id: string;
          p_suspended: boolean;
          p_reason: string;
          p_admin_user_id: string;
          p_admin_email: string;
          p_ip?: string | null;
          p_user_agent?: string | null;
        };
        Returns: undefined;
      };

      admin_cancel_subscription: {
        Args: {
          p_business_id: string;
          p_reason: string;
          p_admin_user_id: string;
          p_admin_email: string;
          p_ip?: string | null;
          p_user_agent?: string | null;
        };
        Returns: undefined;
      };
    };

    Enums: {
      booking_status:
        | 'pending_payment'
        | 'confirmed'
        | 'rescheduled'
        | 'completed'
        | 'cancelled_by_client'
        | 'cancelled_by_business'
        | 'no_show'
        | 'payment_expired';
      booking_source: 'link' | 'qr' | 'instagram' | 'manual' | 'other';
      payment_provider: 'stripe' | 'mercadopago' | 'paddle';
      payment_status:
        | 'pending'
        | 'authorized'
        | 'paid'
        | 'failed'
        | 'cancelled'
        | 'refunded'
        | 'partially_refunded';
      payment_kind: 'deposit' | 'full' | 'no_show_fee';
      business_role: 'owner' | 'admin' | 'staff';
      subscription_tier: 'free' | 'solo' | 'team' | 'studio';
      subscription_status:
        | 'trialing'
        | 'active'
        | 'past_due'
        | 'canceled'
        | 'incomplete'
        | 'incomplete_expired'
        | 'unpaid';
      deposit_type: 'none' | 'percent' | 'fixed';
      override_kind: 'unavailable' | 'available';
      notification_type:
        | 'confirmation'
        | 'reminder'
        | 'rescheduled'
        | 'cancelled'
        | 'post_service'
        | 'business_new_booking'
        | 'business_cancellation'
        | 'trial_ending'
        | 'business_daily_summary';
      notification_channel: 'email' | 'whatsapp' | 'sms';
      notification_status: 'pending' | 'sent' | 'failed' | 'skipped';
    };

    CompositeTypes: Record<never, never>;
  };
};

// ---------------------------------------------------------------------------
// Atajos
// ---------------------------------------------------------------------------

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T];

// Los estados que ocupan tiempo del profesional. Deben coincidir EXACTAMENTE
// con el WHERE del constraint `bookings_no_overlap` y con el de la vista
// `public_busy_slots`. Si divergen, la booking page ofrecerá slots que el
// INSERT rechazará.
export const ACTIVE_BOOKING_STATUSES = [
  'pending_payment',
  'confirmed',
  'rescheduled',
] as const satisfies readonly Enums<'booking_status'>[];
