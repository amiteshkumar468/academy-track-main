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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      attendance_records: {
        Row: {
          check_out_time: string | null
          class_id: string
          course: string
          created_at: string
          date: string
          email_sent: boolean | null
          email_sent_at: string | null
          face_image_url: string | null
          id: string
          role: string
          roll_number: number
          status: string
          student_id: string
          student_name: string
          timestamp: string
        }
        Insert: {
          check_out_time?: string | null
          class_id: string
          course: string
          created_at?: string
          date: string
          email_sent?: boolean | null
          email_sent_at?: string | null
          face_image_url?: string | null
          id?: string
          role?: string
          roll_number: number
          status?: string
          student_id: string
          student_name: string
          timestamp?: string
        }
        Update: {
          check_out_time?: string | null
          class_id?: string
          course?: string
          created_at?: string
          date?: string
          email_sent?: boolean | null
          email_sent_at?: string | null
          face_image_url?: string | null
          id?: string
          role?: string
          roll_number?: number
          status?: string
          student_id?: string
          student_name?: string
          timestamp?: string
        }
        Relationships: []
      }
      classes: {
        Row: {
          category: string
          created_at: string
          faculty_name: string
          id: string
          is_active: boolean
          name: string
          schedule: string
          sub_category: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          faculty_name?: string
          id?: string
          is_active?: boolean
          name: string
          schedule?: string
          sub_category?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          faculty_name?: string
          id?: string
          is_active?: boolean
          name?: string
          schedule?: string
          sub_category?: string
          updated_at?: string
        }
        Relationships: []
      }
      discounts: {
        Row: {
          academic_year: string
          created_at: string
          discount_type: string
          id: string
          is_active: boolean
          is_percentage: boolean
          reason: string | null
          student_id: string
          value: number
        }
        Insert: {
          academic_year?: string
          created_at?: string
          discount_type: string
          id?: string
          is_active?: boolean
          is_percentage?: boolean
          reason?: string | null
          student_id: string
          value?: number
        }
        Update: {
          academic_year?: string
          created_at?: string
          discount_type?: string
          id?: string
          is_active?: boolean
          is_percentage?: boolean
          reason?: string | null
          student_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "discounts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_structures: {
        Row: {
          academic_year: string
          amount: number
          class_id: string
          created_at: string
          fee_type: string
          frequency: string
          id: string
          is_active: boolean
          updated_at: string
        }
        Insert: {
          academic_year?: string
          amount?: number
          class_id: string
          created_at?: string
          fee_type: string
          frequency?: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          academic_year?: string
          amount?: number
          class_id?: string
          created_at?: string
          fee_type?: string
          frequency?: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      fines: {
        Row: {
          amount: number
          created_at: string
          fine_type: string
          id: string
          is_paid: boolean
          reason: string | null
          student_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          fine_type: string
          id?: string
          is_paid?: boolean
          reason?: string | null
          student_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fine_type?: string
          id?: string
          is_paid?: boolean
          reason?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fines_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          created_at: string
          fee_type: string
          id: string
          invoice_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          fee_type: string
          id?: string
          invoice_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee_type?: string
          id?: string
          invoice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          billing_period: string
          class_id: string
          created_at: string
          discount_amount: number
          due_date: string
          fine_amount: number
          id: string
          invoice_number: string
          net_amount: number
          paid_amount: number
          status: string
          student_id: string
          student_name: string
          subtotal: number
          updated_at: string
        }
        Insert: {
          billing_period: string
          class_id: string
          created_at?: string
          discount_amount?: number
          due_date: string
          fine_amount?: number
          id?: string
          invoice_number: string
          net_amount?: number
          paid_amount?: number
          status?: string
          student_id: string
          student_name: string
          subtotal?: number
          updated_at?: string
        }
        Update: {
          billing_period?: string
          class_id?: string
          created_at?: string
          discount_amount?: number
          due_date?: string
          fine_amount?: number
          id?: string
          invoice_number?: string
          net_amount?: number
          paid_amount?: number
          status?: string
          student_id?: string
          student_name?: string
          subtotal?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          class_id: string
          created_at: string
          id: string
          invoice_id: string | null
          notes: string | null
          payment_date: string
          payment_method: string
          payment_number: string
          student_id: string
          student_name: string
          transaction_reference: string | null
        }
        Insert: {
          amount: number
          class_id: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          payment_date?: string
          payment_method?: string
          payment_number: string
          student_id: string
          student_name: string
          transaction_reference?: string | null
        }
        Update: {
          amount?: number
          class_id?: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          payment_date?: string
          payment_method?: string
          payment_number?: string
          student_id?: string
          student_name?: string
          transaction_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      scan_permissions: {
        Row: {
          created_at: string
          global_scanning_enabled: boolean
          id: string
          is_blocked: boolean
          reason: string | null
          student_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          global_scanning_enabled?: boolean
          id?: string
          is_blocked?: boolean
          reason?: string | null
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          global_scanning_enabled?: boolean
          id?: string
          is_blocked?: boolean
          reason?: string | null
          student_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          created_at: string
          department: string
          email: string
          id: string
          name: string
          phone: string
          qr_code_data_url: string | null
          qr_payload: Json | null
          registered_at: string
          role: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          department?: string
          email: string
          id?: string
          name: string
          phone?: string
          qr_code_data_url?: string | null
          qr_payload?: Json | null
          registered_at?: string
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string
          email?: string
          id?: string
          name?: string
          phone?: string
          qr_code_data_url?: string | null
          qr_payload?: Json | null
          registered_at?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          class_id: string
          course: string
          created_at: string
          email: string
          id: string
          name: string
          parent_email: string
          parent_phone: string
          qr_code_data_url: string
          qr_payload: Json
          registered_at: string
          roll_number: number
          updated_at: string
        }
        Insert: {
          class_id: string
          course: string
          created_at?: string
          email: string
          id?: string
          name: string
          parent_email: string
          parent_phone: string
          qr_code_data_url: string
          qr_payload: Json
          registered_at?: string
          roll_number: number
          updated_at?: string
        }
        Update: {
          class_id?: string
          course?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          parent_email?: string
          parent_phone?: string
          qr_code_data_url?: string
          qr_payload?: Json
          registered_at?: string
          roll_number?: number
          updated_at?: string
        }
        Relationships: []
      }
      teachers: {
        Row: {
          class_ids: string[]
          created_at: string
          department: string
          email: string
          id: string
          name: string
          phone: string
          qr_code_data_url: string | null
          qr_payload: Json | null
          registered_at: string
          subject: string
          updated_at: string
        }
        Insert: {
          class_ids?: string[]
          created_at?: string
          department?: string
          email: string
          id?: string
          name: string
          phone?: string
          qr_code_data_url?: string | null
          qr_payload?: Json | null
          registered_at?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          class_ids?: string[]
          created_at?: string
          department?: string
          email?: string
          id?: string
          name?: string
          phone?: string
          qr_code_data_url?: string | null
          qr_payload?: Json | null
          registered_at?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
