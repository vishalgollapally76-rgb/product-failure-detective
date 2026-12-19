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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      batches: {
        Row: {
          batch_id: string
          created_at: string
          first_reported_on: string
          id: string
          is_sample: boolean
          product_name: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          first_reported_on?: string
          id?: string
          is_sample?: boolean
          product_name: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          first_reported_on?: string
          id?: string
          is_sample?: boolean
          product_name?: string
        }
        Relationships: []
      }
      complaint_updates: {
        Row: {
          author_id: string
          complaint_id: string
          created_at: string
          customer_visible: boolean
          id: string
          message: string
          update_type: string
        }
        Insert: {
          author_id: string
          complaint_id: string
          created_at?: string
          customer_visible?: boolean
          id?: string
          message: string
          update_type: string
        }
        Update: {
          author_id?: string
          complaint_id?: string
          created_at?: string
          customer_visible?: boolean
          id?: string
          message?: string
          update_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaint_updates_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaint_updates_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaint_evidence: {
        Row: {
          ai_relevance: Json | null
          complaint_id: string
          created_at: string
          file_size: number
          id: string
          mime_type: string
          original_filename: string
          storage_path: string
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          ai_relevance?: Json | null
          complaint_id: string
          created_at?: string
          file_size: number
          id?: string
          mime_type: string
          original_filename: string
          storage_path: string
          uploader_id: string
        }
        Update: {
          ai_relevance?: Json | null
          complaint_id?: string
          created_at?: string
          file_size?: number
          id?: string
          mime_type?: string
          original_filename?: string
          storage_path?: string
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaint_evidence_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          ai_triage: Json | null
          batch_id: string
          category: string
          created_at: string
          created_by: string | null
          customer_name: string
          description: string
          id: string
          is_sample: boolean
          memory_synced_at: string | null
          product_name: string
          reference: string
          submitted_on: string
        }
        ComputedFields: never
        Insert: {
          ai_triage?: Json | null
          batch_id: string
          category: string
          created_at?: string
          created_by?: string | null
          customer_name: string
          description: string
          id?: string
          is_sample?: boolean
          memory_synced_at?: string | null
          product_name: string
          reference?: string
          submitted_on?: string
        }
        Update: {
          ai_triage?: Json | null
          batch_id?: string
          category?: string
          created_at?: string
          created_by?: string | null
          customer_name?: string
          description?: string
          id?: string
          is_sample?: boolean
          memory_synced_at?: string | null
          product_name?: string
          reference?: string
          submitted_on?: string
        }
        Relationships: []
      }
      defect_alerts: {
        Row: {
          ai_analysed_at: string | null
          ai_analysis: Json | null
          ai_complaint_count: number | null
          batch_ids: string[]
          category: string
          complaint_count: number
          created_at: string
          evidence: NonNullable<Json>
          first_seen: string
          id: string
          last_seen: string
          pattern_key: string
          product_name: string
          score: number
          signal: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_analysed_at?: string | null
          ai_analysis?: Json | null
          ai_complaint_count?: number | null
          batch_ids?: string[]
          category: string
          complaint_count: number
          created_at?: string
          evidence?: NonNullable<Json>
          first_seen: string
          id?: string
          last_seen: string
          pattern_key: string
          product_name: string
          score: number
          signal: string
          updated_at?: string
        }
        Update: {
          ai_analysed_at?: string | null
          ai_analysis?: Json | null
          ai_complaint_count?: number | null
          batch_ids?: string[]
          category?: string
          complaint_count?: number
          created_at?: string
          evidence?: NonNullable<Json>
          first_seen?: string
          id?: string
          last_seen?: string
          pattern_key?: string
          product_name?: string
          score?: number
          signal?: string
          updated_at?: string
        }
        Relationships: []
      }
      investigation_findings: {
        Row: {
          author_name: string
          created_at: string
          created_by: string | null
          id: string
          investigation_id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          created_at?: string
          created_by?: string | null
          id?: string
          investigation_id: string
          note: string
        }
        Update: {
          author_name?: string
          created_at?: string
          created_by?: string | null
          id?: string
          investigation_id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "investigation_findings_investigation_id_fkey"
            columns: ["investigation_id"]
            isOneToOne: false
            referencedRelation: "investigations"
            referencedColumns: ["id"]
          },
        ]
      }
      investigations: {
        Row: {
          batch_ids: string[]
          category: string
          closed_at: string | null
          id: string
          is_sample: boolean
          memory_synced_at: string | null
          opened_at: string
          opened_by: string | null
          outcome: string
          product_name: string
          reference: string
          solution: string
          status: string
          title: string
          updated_at: string
          verification: string
        }
        ComputedFields: never
        Insert: {
          batch_ids?: string[]
          category: string
          closed_at?: string | null
          id?: string
          is_sample?: boolean
          memory_synced_at?: string | null
          opened_at?: string
          opened_by?: string | null
          outcome?: string
          product_name: string
          reference?: string
          solution?: string
          status?: string
          title: string
          updated_at?: string
          verification?: string
        }
        Update: {
          batch_ids?: string[]
          category?: string
          closed_at?: string | null
          id?: string
          is_sample?: boolean
          memory_synced_at?: string | null
          opened_at?: string
          opened_by?: string | null
          outcome?: string
          product_name?: string
          reference?: string
          solution?: string
          status?: string
          title?: string
          updated_at?: string
          verification?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          created_at: string
          id: string
          is_sample: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_sample?: boolean
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_sample?: boolean
          name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
