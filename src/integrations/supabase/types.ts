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
      catalog_sources: {
        Row: {
          accessed_at: string | null
          catalog_id: string
          created_at: string
          id: string
          notes: string
          publisher: string | null
          source_kind: string
          title: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string | null
          catalog_id: string
          created_at?: string
          id: string
          notes?: string
          publisher?: string | null
          source_kind?: string
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          accessed_at?: string | null
          catalog_id?: string
          created_at?: string
          id?: string
          notes?: string
          publisher?: string | null
          source_kind?: string
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalog_sources_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "plant_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_verifications: {
        Row: {
          catalog_id: string
          content_snapshot: NonNullable<Json>
          created_at: string
          id: string
          notes: string
          reviewer: string | null
          source_id: string | null
          status: string
          subject: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          content_snapshot: NonNullable<Json>
          created_at?: string
          id: string
          notes?: string
          reviewer?: string | null
          source_id?: string | null
          status?: string
          subject: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          catalog_id?: string
          content_snapshot?: NonNullable<Json>
          created_at?: string
          id?: string
          notes?: string
          reviewer?: string | null
          source_id?: string | null
          status?: string
          subject?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalog_verifications_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "plant_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_verifications_catalog_id_source_id_fkey"
            columns: ["catalog_id", "source_id"]
            isOneToOne: false
            referencedRelation: "catalog_sources"
            referencedColumns: ["catalog_id", "id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      planner_beds: {
        Row: {
          cells: NonNullable<Json>
          cols: number
          created_at: string
          rows: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cells?: NonNullable<Json>
          cols: number
          created_at?: string
          rows: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cells?: NonNullable<Json>
          cols?: number
          created_at?: string
          rows?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plant_catalog: {
        Row: {
          care: NonNullable<Json>
          common_name: string
          created_at: string
          id: string
          image_attribution: NonNullable<Json>
          image_key: string
          publication_status: string
          scientific_name: string
          taxonomy: NonNullable<Json>
          traits: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          care?: NonNullable<Json>
          common_name: string
          created_at?: string
          id: string
          image_attribution?: NonNullable<Json>
          image_key?: string
          publication_status?: string
          scientific_name: string
          taxonomy?: NonNullable<Json>
          traits?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          care?: NonNullable<Json>
          common_name?: string
          created_at?: string
          id?: string
          image_attribution?: NonNullable<Json>
          image_key?: string
          publication_status?: string
          scientific_name?: string
          taxonomy?: NonNullable<Json>
          traits?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      plants: {
        Row: {
          catalog_id: string | null
          created_at: string
          fertilize_every_days: number
          health: string
          id: string
          image_key: string
          last_fertilized: string
          last_watered: string
          location: string
          name: string
          species: string
          sunlight: string
          updated_at: string
          user_id: string
          water_every_days: number
        }
        ComputedFields: never
        Insert: {
          catalog_id?: string | null
          created_at?: string
          fertilize_every_days: number
          health: string
          id: string
          image_key?: string
          last_fertilized: string
          last_watered: string
          location?: string
          name: string
          species?: string
          sunlight: string
          updated_at?: string
          user_id: string
          water_every_days: number
        }
        Update: {
          catalog_id?: string | null
          created_at?: string
          fertilize_every_days?: number
          health?: string
          id?: string
          image_key?: string
          last_fertilized?: string
          last_watered?: string
          location?: string
          name?: string
          species?: string
          sunlight?: string
          updated_at?: string
          user_id?: string
          water_every_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "plants_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "plant_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          location: string
          notify_planting: boolean
          notify_watering: boolean
          units: string
          updated_at: string
          weekly_digest: boolean
          zone: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          location?: string
          notify_planting?: boolean
          notify_watering?: boolean
          units?: string
          updated_at?: string
          weekly_digest?: boolean
          zone?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          location?: string
          notify_planting?: boolean
          notify_watering?: boolean
          units?: string
          updated_at?: string
          weekly_digest?: boolean
          zone?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          created_at: string
          done: boolean
          due: string
          id: string
          image_key: string | null
          plant_id: string | null
          time: string | null
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          due: string
          id: string
          image_key?: string | null
          plant_id?: string | null
          time?: string | null
          title: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          done?: boolean
          due?: string
          id?: string
          image_key?: string | null
          plant_id?: string | null
          time?: string | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
