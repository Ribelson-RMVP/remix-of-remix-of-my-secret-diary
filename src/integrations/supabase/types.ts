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
      app_release: {
        Row: {
          download_url: string
          force_update: boolean
          id: number
          notes: string
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          download_url?: string
          force_update?: boolean
          id?: number
          notes?: string
          updated_at?: string
          version?: string
        }
        Update: {
          download_url?: string
          force_update?: boolean
          id?: number
          notes?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          diary_id: string
          files: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body?: string
          created_at?: string
          diary_id: string
          files?: NonNullable<Json>
          id?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          diary_id?: string
          files?: NonNullable<Json>
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_seen: {
        Row: {
          diary_id: string
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          diary_id: string
          seen_at?: string
          user_id?: string
        }
        Update: {
          diary_id?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_seen_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
        ]
      }
      diaries: {
        Row: {
          created_at: string
          id: string
          key: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          name?: string
        }
        Relationships: []
      }
      feedbacks: {
        Row: {
          admin_reply: string | null
          category: string
          created_at: string
          id: string
          message: string
          replied_at: string | null
          status: string
          updated_at: string
          user_email: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          category: string
          created_at?: string
          id?: string
          message: string
          replied_at?: string | null
          status?: string
          updated_at?: string
          user_email?: string
          user_id?: string
        }
        Update: {
          admin_reply?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          replied_at?: string | null
          status?: string
          updated_at?: string
          user_email?: string
          user_id?: string
        }
        Relationships: []
      }
      join_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          diary_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          diary_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          diary_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "join_requests_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          diary_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          diary_id: string
          joined_at?: string
          role: string
          user_id: string
        }
        Update: {
          diary_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "members_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
        ]
      }
      moments: {
        Row: {
          author_id: string
          caption: string
          created_at: string
          diary_id: string
          file: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          caption?: string
          created_at?: string
          diary_id: string
          file?: NonNullable<Json>
          id?: string
        }
        Update: {
          author_id?: string
          caption?: string
          created_at?: string
          diary_id?: string
          file?: NonNullable<Json>
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moments_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
        ]
      }
      page_reads: {
        Row: {
          diary_id: string
          id: string
          page_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          diary_id: string
          id?: string
          page_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          diary_id?: string
          id?: string
          page_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "page_reads_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "page_reads_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "pages"
            referencedColumns: ["id"]
          },
        ]
      }
      pages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          diary_id: string
          files: NonNullable<Json>
          id: string
          mood: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body?: string
          created_at?: string
          diary_id: string
          files?: NonNullable<Json>
          id?: string
          mood?: string
          title?: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          diary_id?: string
          files?: NonNullable<Json>
          id?: string
          mood?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pages_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
        ]
      }
      paypal_orders: {
        Row: {
          capture_id: string | null
          cents: number
          created_at: string
          currency: string
          id: string
          kind: string
          months: number
          pack_gb: number
          paypal_id: string | null
          period: string | null
          quantity: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id?: string | null
          cents: number
          created_at?: string
          currency?: string
          id: string
          kind: string
          months?: number
          pack_gb?: number
          paypal_id?: string | null
          period?: string | null
          quantity?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          capture_id?: string | null
          cents?: number
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          months?: number
          pack_gb?: number
          paypal_id?: string | null
          period?: string | null
          quantity?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plan_entitlements: {
        Row: {
          bonus_storage_bytes: number
          created_at: string
          extra: number
          is_suspended: boolean
          pro_until: string | null
          storage_pack_bytes: number
          storage_pack_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_storage_bytes?: number
          created_at?: string
          extra?: number
          is_suspended?: boolean
          pro_until?: string | null
          storage_pack_bytes?: number
          storage_pack_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bonus_storage_bytes?: number
          created_at?: string
          extra?: number
          is_suspended?: boolean
          pro_until?: string | null
          storage_pack_bytes?: number
          storage_pack_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id: string
          name?: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      promo_code_redemptions: {
        Row: {
          id: string
          promo_code_id: string
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          promo_code_id: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          id?: string
          promo_code_id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_code_redemptions_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          benefit_type: string
          benefit_value: number
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          times_used: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          benefit_type: string
          benefit_value?: number
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          times_used?: number
          updated_at?: string
        }
        Update: {
          benefit_type?: string
          benefit_value?: number
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          times_used?: number
          updated_at?: string
        }
        Relationships: []
      }
      reflex_reads: {
        Row: {
          diary_id: string
          id: string
          read_at: string
          reflex_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          diary_id: string
          id?: string
          read_at?: string
          reflex_id: string
          user_id?: string
        }
        Update: {
          diary_id?: string
          id?: string
          read_at?: string
          reflex_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reflex_reads_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reflex_reads_reflex_id_fkey"
            columns: ["reflex_id"]
            isOneToOne: false
            referencedRelation: "reflexos"
            referencedColumns: ["id"]
          },
        ]
      }
      reflexos: {
        Row: {
          author_id: string
          body: string
          created_at: string
          diary_id: string
          files: NonNullable<Json>
          id: string
          mood: string
          num: number | null
          sub: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body?: string
          created_at?: string
          diary_id: string
          files?: NonNullable<Json>
          id?: string
          mood?: string
          num?: number | null
          sub?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          diary_id?: string
          files?: NonNullable<Json>
          id?: string
          mood?: string
          num?: number | null
          sub?: string
        }
        Relationships: [
          {
            foreignKeyName: "reflexos_diary_id_fkey"
            columns: ["diary_id"]
            isOneToOne: false
            referencedRelation: "diaries"
            referencedColumns: ["id"]
          },
        ]
      }
      user_storage_ledger: {
        Row: {
          bytes_used: number
          files_count: number
          last_calculated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bytes_used?: number
          files_count?: number
          last_calculated_at?: string
          user_id: string
        }
        Update: {
          bytes_used?: number
          files_count?: number
          last_calculated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_storage: {
        Args: { p_bytes: number; p_files: number; p_user: string }
        Returns: number
      }
      apply_paypal_capture: {
        Args: { p_capture: string; p_order: string }
        Returns: undefined
      }
      can_view_profile: { Args: { p_profile_id: string }; Returns: boolean }
      cancel_join_request: { Args: { p_diary_id: string }; Returns: undefined }
      create_diary: { Args: { p_name: string }; Returns: Json }
      decide_join_request: {
        Args: { p_decision: string; p_diary_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_diary_as_owner: { Args: { p_diary_id: string }; Returns: boolean }
      is_diary_guest: { Args: { p_diary_id: string }; Returns: boolean }
      is_diary_member: { Args: { p_diary_id: string }; Returns: boolean }
      is_diary_owner: { Args: { p_diary_id: string }; Returns: boolean }
      join_diary: { Args: { p_key: string }; Returns: Json }
      list_join_requests: {
        Args: { p_diary_id: string }
        Returns: {
          created_at: string
          email: string
          name: string
          status: string
          user_id: string
        }[]
      }
      my_join_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          diary_id: string
          status: string
        }[]
      }
      redeem_promo: { Args: { p_code: string; p_user: string }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
