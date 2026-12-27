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
      journal_trades: {
        Row: {
          account_balance: number | null
          asset_class: string
          checklist: Json | null
          cost: number | null
          created_at: string
          duration_minutes: number | null
          entry_price: number | null
          exit_price: number | null
          id: string
          lots: number | null
          market_conditions: string | null
          net_gain: number | null
          notes: string | null
          pair: string
          pct: number | null
          setup: string | null
          side: string
          stop_loss: number | null
          take_profit: number | null
          target_stop_note: string | null
          trade_date: string
          trade_time: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_balance?: number | null
          asset_class?: string
          checklist?: Json | null
          cost?: number | null
          created_at?: string
          duration_minutes?: number | null
          entry_price?: number | null
          exit_price?: number | null
          id?: string
          lots?: number | null
          market_conditions?: string | null
          net_gain?: number | null
          notes?: string | null
          pair: string
          pct?: number | null
          setup?: string | null
          side?: string
          stop_loss?: number | null
          take_profit?: number | null
          target_stop_note?: string | null
          trade_date?: string
          trade_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_balance?: number | null
          asset_class?: string
          checklist?: Json | null
          cost?: number | null
          created_at?: string
          duration_minutes?: number | null
          entry_price?: number | null
          exit_price?: number | null
          id?: string
          lots?: number | null
          market_conditions?: string | null
          net_gain?: number | null
          notes?: string | null
          pair?: string
          pct?: number | null
          setup?: string | null
          side?: string
          stop_loss?: number | null
          take_profit?: number | null
          target_stop_note?: string | null
          trade_date?: string
          trade_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      risk_limits: {
        Row: {
          max_daily_loss: number | null
          max_trades_per_day: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          max_daily_loss?: number | null
          max_trades_per_day?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          max_daily_loss?: number | null
          max_trades_per_day?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      signal_log: {
        Row: {
          candle_time: string | null
          created_at: string
          entry: number
          id: string
          pattern: string | null
          resolved_at: string | null
          resolved_price: number | null
          side: string
          status: string
          stop: number
          symbol: string
          target: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candle_time?: string | null
          created_at?: string
          entry: number
          id?: string
          pattern?: string | null
          resolved_at?: string | null
          resolved_price?: number | null
          side: string
          status?: string
          stop: number
          symbol: string
          target: number
          user_id?: string
        }
        Update: {
          candle_time?: string | null
          created_at?: string
          entry?: number
          id?: string
          pattern?: string | null
          resolved_at?: string | null
          resolved_price?: number | null
          side?: string
          status?: string
          stop?: number
          symbol?: string
          target?: number
          user_id?: string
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
