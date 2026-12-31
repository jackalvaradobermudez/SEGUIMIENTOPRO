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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          business_id: string
          created_at: string
          entity: string
          entity_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          business_id: string
          created_at?: string
          entity: string
          entity_id: string
          id?: string
        }
        Update: {
          action?: string
          business_id?: string
          created_at?: string
          entity?: string
          entity_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          active_order_points: number | null
          circle_months: number | null
          circle_until: string | null
          company: string | null
          company_country: string | null
          company_joined_on: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          description: string | null
          email_client_alerts: boolean
          email_weekly_summary: boolean
          id: string
          last_active_order_on: string | null
          logo_url: string | null
          name: string
          national_area: string | null
          order_minimums: Json | null
          plan: string
          plan_expires_at: string | null
          referred_by: string | null
          timezone: string
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_order_points?: number | null
          circle_months?: number | null
          circle_until?: string | null
          company?: string | null
          company_country?: string | null
          company_joined_on?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string | null
          email_client_alerts?: boolean
          email_weekly_summary?: boolean
          id?: string
          last_active_order_on?: string | null
          logo_url?: string | null
          name: string
          national_area?: string | null
          order_minimums?: Json | null
          plan?: string
          plan_expires_at?: string | null
          referred_by?: string | null
          timezone?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active_order_points?: number | null
          circle_months?: number | null
          circle_until?: string | null
          company?: string | null
          company_country?: string | null
          company_joined_on?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string | null
          email_client_alerts?: boolean
          email_weekly_summary?: boolean
          id?: string
          last_active_order_on?: string | null
          logo_url?: string | null
          name?: string
          national_area?: string | null
          order_minimums?: Json | null
          plan?: string
          plan_expires_at?: string | null
          referred_by?: string | null
          timezone?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      catalog_lists: {
        Row: {
          applied_at: string
          applied_by: string | null
          changes: Json
          id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          applied_by?: string | null
          changes: Json
          id?: string
        }
        Update: {
          applied_at?: string
          applied_by?: string | null
          changes?: Json
          id?: string
        }
        Relationships: []
      }
      catalog_products: {
        Row: {
          category: string | null
          created_at: string
          default_price: number
          id: string
          image_url: string | null
          is_current: boolean
          name: string
          points: number | null
          sku: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          default_price?: number
          id?: string
          image_url?: string | null
          is_current?: boolean
          name: string
          points?: number | null
          sku?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          default_price?: number
          id?: string
          image_url?: string | null
          is_current?: boolean
          name?: string
          points?: number | null
          sku?: string | null
        }
        Relationships: []
      }
      client_groups: {
        Row: {
          business_id: string
          created_at: string
          credit_days: number
          deleted_at: string | null
          discount_percent: number
          id: string
          name: string
          shipping_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          credit_days?: number
          deleted_at?: string | null
          discount_percent?: number
          id?: string
          name: string
          shipping_cost?: number
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          credit_days?: number
          deleted_at?: string | null
          discount_percent?: number
          id?: string
          name?: string
          shipping_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_groups_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address: string | null
          birthday: string | null
          business_id: string
          company: string | null
          consent_token: string
          created_at: string
          deleted_at: string | null
          email: string | null
          group_id: string | null
          id: string
          id_number: string | null
          name: string
          notes: string | null
          phone: string | null
          tags: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          birthday?: string | null
          business_id: string
          company?: string | null
          consent_token?: string
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          group_id?: string | null
          id?: string
          id_number?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          birthday?: string | null
          business_id?: string
          company?: string | null
          consent_token?: string
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          group_id?: string | null
          id?: string
          id_number?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "client_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_actions: {
        Row: {
          action_date: string
          action_type: Database["public"]["Enums"]["collection_type"]
          business_id: string
          client_id: string
          created_at: string
          id: string
          notes: string | null
          promised_amount: number | null
          promised_date: string | null
          reminder_id: string | null
          result: Database["public"]["Enums"]["collection_result"] | null
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          action_date?: string
          action_type: Database["public"]["Enums"]["collection_type"]
          business_id: string
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          promised_amount?: number | null
          promised_date?: string | null
          reminder_id?: string | null
          result?: Database["public"]["Enums"]["collection_result"] | null
          sale_id: string
        }
        Update: {
          action_date?: string
          action_type?: Database["public"]["Enums"]["collection_type"]
          business_id?: string
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          promised_amount?: number | null
          promised_date?: string | null
          reminder_id?: string | null
          result?: Database["public"]["Enums"]["collection_result"] | null
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_actions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_actions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_actions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "collection_actions_reminder_id_fkey"
            columns: ["reminder_id"]
            isOneToOne: false
            referencedRelation: "contact_reminders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_actions_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_actions_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "collection_actions_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "collection_actions_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "collection_actions_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      contact_consents: {
        Row: {
          business_id: string
          channel: string
          client_id: string
          consent_text: string | null
          contact: string | null
          created_at: string
          granted: boolean
          id: number
          purpose: string
          source: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          channel: string
          client_id: string
          consent_text?: string | null
          contact?: string | null
          created_at?: string
          granted: boolean
          id?: never
          purpose?: string
          source: string
        }
        Update: {
          business_id?: string
          channel?: string
          client_id?: string
          consent_text?: string | null
          contact?: string | null
          created_at?: string
          granted?: boolean
          id?: never
          purpose?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_consents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      contact_reminders: {
        Row: {
          business_id: string
          channel: string
          client_id: string
          created_at: string
          id: string
          keys: string[]
        }
        ComputedFields: never
        Insert: {
          business_id: string
          channel: string
          client_id: string
          created_at?: string
          id?: string
          keys: string[]
        }
        Update: {
          business_id?: string
          channel?: string
          client_id?: string
          created_at?: string
          id?: string
          keys?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "contact_reminders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reminders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_reminders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      documents: {
        Row: {
          business_id: string
          created_at: string
          deleted_at: string | null
          file_type: string
          filename: string
          id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          deleted_at?: string | null
          file_type: string
          filename: string
          id?: string
          storage_path: string
        }
        Update: {
          business_id?: string
          created_at?: string
          deleted_at?: string | null
          file_type?: string
          filename?: string
          id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      email_log: {
        Row: {
          business_id: string
          created_at: string
          dedupe_key: string
          id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          dedupe_key: string
          id?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          dedupe_key?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          business_id: string
          collection_target: number | null
          created_at: string
          id: string
          period_month: number
          period_year: number
          sales_target: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          collection_target?: number | null
          created_at?: string
          id?: string
          period_month: number
          period_year: number
          sales_target?: number | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          collection_target?: number | null
          created_at?: string
          id?: string
          period_month?: number
          period_year?: number
          sales_target?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          business_id: string
          created_at: string
          id: string
          notes: string | null
          product_id: string
          quantity: number
          reason: string
          type: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          notes?: string | null
          product_id: string
          quantity: number
          reason: string
          type: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string
          quantity?: number
          reason?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_products"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount_in_cents: number
          business_id: string
          created_at: string
          currency: string
          id: string
          plan: string
          reference: string
          status: string
          updated_at: string
          wompi_transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_in_cents: number
          business_id: string
          created_at?: string
          currency?: string
          id?: string
          plan?: string
          reference: string
          status?: string
          updated_at?: string
          wompi_transaction_id?: string | null
        }
        Update: {
          amount_in_cents?: number
          business_id?: string
          created_at?: string
          currency?: string
          id?: string
          plan?: string
          reference?: string
          status?: string
          updated_at?: string
          wompi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          deleted_at: string | null
          id: string
          notes: string | null
          payment_date: string
          payment_method: Database["public"]["Enums"]["payment_method_type"]
          receipt_number: string | null
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: Database["public"]["Enums"]["payment_method_type"]
          receipt_number?: string | null
          sale_id: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: Database["public"]["Enums"]["payment_method_type"]
          receipt_number?: string | null
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      point_adjustments: {
        Row: {
          adjusted_on: string
          business_id: string
          created_at: string
          id: string
          points: number
          reason: string
        }
        ComputedFields: never
        Insert: {
          adjusted_on: string
          business_id: string
          created_at?: string
          id?: string
          points: number
          reason: string
        }
        Update: {
          adjusted_on?: string
          business_id?: string
          created_at?: string
          id?: string
          points?: number
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_adjustments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      product_barcodes: {
        Row: {
          business_id: string
          catalog_product_id: string | null
          code: string
          created_at: string
          product_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          catalog_product_id?: string | null
          code: string
          created_at?: string
          product_id?: string | null
        }
        Update: {
          business_id?: string
          catalog_product_id?: string | null
          code?: string
          created_at?: string
          product_id?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          business_id: string
          catalog_points: number | null
          catalog_price: number | null
          catalog_product_id: string | null
          category: string | null
          cost_is_estimated: boolean
          cost_price: number | null
          created_at: string
          default_price: number
          deleted_at: string | null
          description: string | null
          expiry_date: string | null
          id: string
          image_url: string | null
          is_active: boolean
          lot: string | null
          name: string
          points: number | null
          repurchase_days: number | null
          sku: string | null
          stock: number | null
          stock_minimum: number | null
          track_stock: boolean
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          catalog_points?: number | null
          catalog_price?: number | null
          catalog_product_id?: string | null
          category?: string | null
          cost_is_estimated?: boolean
          cost_price?: number | null
          created_at?: string
          default_price?: number
          deleted_at?: string | null
          description?: string | null
          expiry_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          lot?: string | null
          name: string
          points?: number | null
          repurchase_days?: number | null
          sku?: string | null
          stock?: number | null
          stock_minimum?: number | null
          track_stock?: boolean
          unit?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          catalog_points?: number | null
          catalog_price?: number | null
          catalog_product_id?: string | null
          category?: string | null
          cost_is_estimated?: boolean
          cost_price?: number | null
          created_at?: string
          default_price?: number
          deleted_at?: string | null
          description?: string | null
          expiry_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          lot?: string | null
          name?: string
          points?: number | null
          repurchase_days?: number | null
          sku?: string | null
          stock?: number | null
          stock_minimum?: number | null
          track_stock?: boolean
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_catalog_product_id_fkey"
            columns: ["catalog_product_id"]
            isOneToOne: false
            referencedRelation: "catalog_products"
            referencedColumns: ["id"]
          },
        ]
      }
      program_periods: {
        Row: {
          business_id: string
          created_at: string
          ends_on: string
          goal_points: number
          id: string
          is_confirmed: boolean
          levels: NonNullable<Json>
          starts_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          ends_on: string
          goal_points: number
          id?: string
          is_confirmed?: boolean
          levels: NonNullable<Json>
          starts_on: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          ends_on?: string
          goal_points?: number
          id?: string
          is_confirmed?: boolean
          levels?: NonNullable<Json>
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_periods_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      public_catalogs: {
        Row: {
          business_id: string
          created_at: string
          is_active: boolean
          slug: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          is_active?: boolean
          slug: string
          whatsapp?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          is_active?: boolean
          slug?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      quote_items: {
        Row: {
          description: string
          id: string
          list_price: number | null
          position: number
          product_id: string | null
          quantity: number
          quote_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: string
          list_price?: number | null
          position: number
          product_id?: string | null
          quantity: number
          quote_id: string
          unit_price: number
        }
        Update: {
          description?: string
          id?: string
          list_price?: number | null
          position?: number
          product_id?: string | null
          quantity?: number
          quote_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "v_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          business_id: string
          client_id: string
          created_at: string
          discount: number
          id: string
          notes: string | null
          quote_date: string
          quote_number: number
          request_id: string | null
          request_name: string | null
          request_note: string | null
          sale_id: string | null
          shipping_cost: number
          status: string
          updated_at: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_id: string
          created_at?: string
          discount?: number
          id?: string
          notes?: string | null
          quote_date: string
          quote_number: number
          request_id?: string | null
          request_name?: string | null
          request_note?: string | null
          sale_id?: string | null
          shipping_cost?: number
          status?: string
          updated_at?: string
          valid_until: string
        }
        Update: {
          business_id?: string
          client_id?: string
          created_at?: string
          discount?: number
          id?: string
          notes?: string | null
          quote_date?: string
          quote_number?: number
          request_id?: string | null
          request_name?: string | null
          request_note?: string | null
          sale_id?: string | null
          shipping_cost?: number
          status?: string
          updated_at?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      rank_history: {
        Row: {
          business_id: string
          created_at: string
          id: string
          rank: string
          since: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          rank: string
          since: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          rank?: string
          since?: string
        }
        Relationships: [
          {
            foreignKeyName: "rank_history_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          business_id: string
          client_id: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          is_completed: boolean
          remind_at: string
          reminder_type: Database["public"]["Enums"]["reminder_type"]
          sale_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_completed?: boolean
          remind_at: string
          reminder_type: Database["public"]["Enums"]["reminder_type"]
          sale_id?: string | null
          title: string
        }
        Update: {
          business_id?: string
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_completed?: boolean
          remind_at?: string
          reminder_type?: Database["public"]["Enums"]["reminder_type"]
          sale_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "reminders_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "reminders_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "reminders_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "reminders_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      repurchase_followups: {
        Row: {
          action: string
          business_id: string
          client_id: string
          created_at: string
          hidden_until: string | null
          id: string
          keys: string[]
        }
        ComputedFields: never
        Insert: {
          action: string
          business_id: string
          client_id: string
          created_at?: string
          hidden_until?: string | null
          id?: string
          keys: string[]
        }
        Update: {
          action?: string
          business_id?: string
          client_id?: string
          created_at?: string
          hidden_until?: string | null
          id?: string
          keys?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "repurchase_followups_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_followups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_followups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      sale_drafts: {
        Row: {
          business_id: string
          created_at: string
          data: Json
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          data: Json
          id: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          data?: Json
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_drafts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_installments: {
        Row: {
          amount: number
          created_at: string
          due_date: string
          id: string
          number: number
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          due_date: string
          id?: string
          number: number
          sale_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string
          id?: string
          number?: number
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_installments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_installments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_installments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_installments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_installments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      sale_items: {
        Row: {
          cost_is_estimated: boolean
          created_at: string
          description: string
          id: string
          product_id: string | null
          quantity: number
          sale_id: string
          subtotal: number | null
          unit_cost: number | null
          unit_points: number | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          cost_is_estimated?: boolean
          created_at?: string
          description: string
          id?: string
          product_id?: string | null
          quantity?: number
          sale_id: string
          subtotal?: never
          unit_cost?: number | null
          unit_points?: number | null
          unit_price: number
        }
        Update: {
          cost_is_estimated?: boolean
          created_at?: string
          description?: string
          id?: string
          product_id?: string | null
          quantity?: number
          sale_id?: string
          subtotal?: never
          unit_cost?: number | null
          unit_points?: number | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      sales: {
        Row: {
          balance: number | null
          business_id: string
          client_id: string
          created_at: string
          deleted_at: string | null
          discount: number
          due_date: string | null
          id: string
          installments: number | null
          notes: string | null
          paid_amount: number
          payment_method: Database["public"]["Enums"]["payment_method_type"]
          sale_date: string
          sale_number: number
          sale_type: Database["public"]["Enums"]["sale_type"]
          shipping_cost: number
          status: Database["public"]["Enums"]["sale_status"]
          subtotal: number
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: never
          business_id: string
          client_id: string
          created_at?: string
          deleted_at?: string | null
          discount?: number
          due_date?: string | null
          id?: string
          installments?: number | null
          notes?: string | null
          paid_amount?: number
          payment_method?: Database["public"]["Enums"]["payment_method_type"]
          sale_date?: string
          sale_number?: number
          sale_type?: Database["public"]["Enums"]["sale_type"]
          shipping_cost?: number
          status?: Database["public"]["Enums"]["sale_status"]
          subtotal?: number
          total_amount?: number
          updated_at?: string
        }
        Update: {
          balance?: never
          business_id?: string
          client_id?: string
          created_at?: string
          deleted_at?: string | null
          discount?: number
          due_date?: string | null
          id?: string
          installments?: number | null
          notes?: string | null
          paid_amount?: number
          payment_method?: Database["public"]["Enums"]["payment_method_type"]
          sale_date?: string
          sale_number?: number
          sale_type?: Database["public"]["Enums"]["sale_type"]
          shipping_cost?: number
          status?: Database["public"]["Enums"]["sale_status"]
          subtotal?: number
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      supplier_order_items: {
        Row: {
          cost_after: number | null
          cost_before: number | null
          cost_before_is_estimated: boolean | null
          description: string
          from_set: boolean
          id: string
          order_id: string
          position: number
          product_id: string | null
          quantity: number
          unit_points: number | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          cost_after?: number | null
          cost_before?: number | null
          cost_before_is_estimated?: boolean | null
          description: string
          from_set?: boolean
          id?: string
          order_id: string
          position: number
          product_id?: string | null
          quantity: number
          unit_points?: number | null
          unit_price: number
        }
        Update: {
          cost_after?: number | null
          cost_before?: number | null
          cost_before_is_estimated?: boolean | null
          description?: string
          from_set?: boolean
          id?: string
          order_id?: string
          position?: number
          product_id?: string | null
          quantity?: number
          unit_points?: number | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "supplier_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_supplier_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_low_stock_products"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_orders: {
        Row: {
          business_id: string
          company_order_number: string | null
          created_at: string
          discount_percent: number
          document_id: string | null
          id: string
          notes: string | null
          order_date: string
          order_number: number
          received_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          company_order_number?: string | null
          created_at?: string
          discount_percent?: number
          document_id?: string | null
          id?: string
          notes?: string | null
          order_date: string
          order_number: number
          received_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          company_order_number?: string | null
          created_at?: string
          discount_percent?: number
          document_id?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          order_number?: number
          received_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_orders_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_links: {
        Row: {
          accepted_at: string
          consent_text: string
          id: string
          leader_business_id: string
          member_business_id: string
          member_id: string | null
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          consent_text: string
          id?: string
          leader_business_id: string
          member_business_id: string
          member_id?: string | null
          revoked_at?: string | null
        }
        Update: {
          accepted_at?: string
          consent_text?: string
          id?: string
          leader_business_id?: string
          member_business_id?: string
          member_id?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unit_links_leader_business_id_fkey"
            columns: ["leader_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_links_member_business_id_fkey"
            columns: ["member_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_links_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "unit_members"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_member_months: {
        Row: {
          member_id: string
          month: string
          points: number
        }
        ComputedFields: never
        Insert: {
          member_id: string
          month: string
          points: number
        }
        Update: {
          member_id?: string
          month?: string
          points?: number
        }
        Relationships: [
          {
            foreignKeyName: "unit_member_months_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "unit_members"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          invite_token: string
          joined_on: string | null
          last_active_on: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          invite_token?: string
          joined_on?: string | null
          last_active_on?: string | null
          name: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          invite_token?: string
          joined_on?: string | null
          last_active_on?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_templates: {
        Row: {
          business_id: string
          created_at: string | null
          deleted_at: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          message_body: string
          name: string
          template_type: Database["public"]["Enums"]["whatsapp_template_type"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          message_body: string
          name: string
          template_type: Database["public"]["Enums"]["whatsapp_template_type"]
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          message_body?: string
          name?: string
          template_type?: Database["public"]["Enums"]["whatsapp_template_type"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_aging_report: {
        Row: {
          aging_bucket: string | null
          balance: number | null
          business_id: string | null
          client_id: string | null
          client_name: string | null
          client_phone: string | null
          days_overdue: number | null
          due_date: string | null
          installment_count: number | null
          installment_number: number | null
          last_collection_date: string | null
          last_collection_result:
            | Database["public"]["Enums"]["collection_result"]
            | null
          paid_amount: number | null
          sale_date: string | null
          sale_id: string | null
          sale_number: number | null
          total_amount: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      v_client_consents: {
        Row: {
          business_id: string | null
          channel: string | null
          client_id: string | null
          created_at: string | null
          granted: boolean | null
          source: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contact_consents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      v_client_purchases: {
        Row: {
          business_id: string | null
          client_id: string | null
          product_id: string | null
          quantity: number | null
          sale_date: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_catalog_changes: {
        Row: {
          business_id: string | null
          image_url: string | null
          name: string | null
          new_points: number | null
          new_price: number | null
          old_catalog_price: number | null
          points: number | null
          price: number | null
          product_id: string | null
          sku: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_low_stock_products: {
        Row: {
          business_id: string | null
          id: string | null
          name: string | null
          sku: string | null
          stock: number | null
          stock_minimum: number | null
          units_needed: number | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          id?: string | null
          name?: string | null
          sku?: string | null
          stock?: number | null
          stock_minimum?: number | null
          units_needed?: never
        }
        Update: {
          business_id?: string | null
          id?: string | null
          name?: string | null
          sku?: string | null
          stock?: number | null
          stock_minimum?: number | null
          units_needed?: never
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      v_portfolio_summary: {
        Row: {
          business_id: string | null
          clients_with_debt: number | null
          due_next_7_days: number | null
          open_sales: number | null
          total_collected: number | null
          total_overdue: number | null
          total_pending: number | null
          total_sold: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      v_program_progress: {
        Row: {
          adjusted_points: number | null
          business_id: string | null
          ends_on: string | null
          goal_points: number | null
          id: string | null
          is_confirmed: boolean | null
          levels: Json | null
          ordered_points: number | null
          pending_points: number | null
          sold_items_without_points: number | null
          sold_points: number | null
          starts_on: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "program_periods_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      v_product_activity: {
        Row: {
          business_id: string | null
          incoming: number | null
          last_sale_date: string | null
          product_id: string | null
          sold_30: number | null
          sold_90: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_public_catalog_products: {
        Row: {
          business_id: string | null
          category: string | null
          id: string | null
          image_url: string | null
          max_quantity: number | null
          name: string | null
          price: number | null
          sku: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_consents: {
        Row: {
          business_id: string | null
          channel: string | null
          client_id: string | null
          created_at: string | null
          granted: boolean | null
          source: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contact_consents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      v_quotes: {
        Row: {
          business_id: string | null
          client_id: string | null
          client_name: string | null
          client_phone: string | null
          cost: number | null
          discount: number | null
          id: string | null
          missing_cost_items: number | null
          notes: string | null
          quote_date: string | null
          quote_number: number | null
          request_id: string | null
          request_name: string | null
          request_note: string | null
          sale_id: string | null
          shipping_cost: number | null
          status: string | null
          subtotal: number | null
          total_amount: number | null
          valid_until: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "quotes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_aging_report"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_receivables"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_sale_profit"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "quotes_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "v_upcoming_collections"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      v_receivables: {
        Row: {
          balance: number | null
          business_id: string | null
          client_id: string | null
          due_date: string | null
          installment_count: number | null
          installment_number: number | null
          sale_id: string | null
          sale_number: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
      v_sale_profit: {
        Row: {
          business_id: string | null
          collected_profit: number | null
          cost: number | null
          fillable_cost_items: number | null
          is_estimated: boolean | null
          missing_cost_items: number | null
          paid_amount: number | null
          profit: number | null
          sale_date: string | null
          sale_id: string | null
          shipping_cost: number | null
          total_amount: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      v_supplier_orders: {
        Row: {
          business_id: string | null
          discount_percent: number | null
          document_id: string | null
          id: string | null
          missing_points_items: number | null
          notes: string | null
          order_date: string | null
          order_number: number | null
          points: number | null
          received_date: string | null
          status: string | null
          subtotal: number | null
          total_amount: number | null
          units: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "supplier_orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_orders_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_history: {
        Row: {
          business_id: string | null
          change: number | null
          day: string | null
          document_id: string | null
          document_number: number | null
          happened_at: string | null
          id: string | null
          notes: string | null
          product_id: string | null
          reason: string | null
          source: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_upcoming_birthdays: {
        Row: {
          birth_day: number | null
          birth_month: number | null
          birthday: string | null
          business_id: string | null
          client_id: string | null
          name: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          birth_day?: never
          birth_month?: never
          birthday?: string | null
          business_id?: string | null
          client_id?: string | null
          name?: string | null
          phone?: string | null
        }
        Update: {
          birth_day?: never
          birth_month?: never
          birthday?: string | null
          business_id?: string | null
          client_id?: string | null
          name?: string | null
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      v_upcoming_collections: {
        Row: {
          balance: number | null
          business_id: string | null
          client_id: string | null
          client_name: string | null
          client_phone: string | null
          days_until_due: number | null
          due_date: string | null
          installment_count: number | null
          installment_number: number | null
          sale_id: string | null
          sale_number: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_upcoming_birthdays"
            referencedColumns: ["client_id"]
          },
        ]
      }
    }
    Functions: {
      accept_unit_invite: {
        Args: { p_consent_text: string; p_token: string }
        Returns: undefined
      }
      apply_catalog_list: {
        Args: { p_added: Json; p_back: string[]; p_left: string[]; p_updates: Json }
        Returns: undefined
      }
      cancel_sale: {
        Args: { p_business_id: string; p_refunded?: boolean | null; p_sale_id: string }
        Returns: undefined
      }
      delete_sale: {
        Args: { p_business_id: string; p_confirm_number?: number | null; p_sale_id: string }
        Returns: undefined
      }
      create_sale: {
        Args: {
          p_business_id: string
          p_client_id: string
          p_discount: number
          p_due_date: string | null
          p_installments?: Json
          p_items: Json
          p_notes: string | null
          p_payment_method: Database["public"]["Enums"]["payment_method_type"]
          p_sale_date: string
          p_sale_id: string
          p_sale_type: Database["public"]["Enums"]["sale_type"]
          p_shipping_cost: number
        }
        Returns: string
      }
      convert_quote_to_sale: {
        Args: {
          p_expected_total: number
          p_installments?: Json
          p_payment_method: Database["public"]["Enums"]["payment_method_type"]
          p_quote_id: string
          p_sale_date: string
        }
        Returns: string
      }
      count_clients_with_recent_action: {
        Args: { p_business_id: string; p_days?: number }
        Returns: number
      }
      estimate_product_costs: {
        Args: { p_business_id: string; p_discount_percent: number }
        Returns: number
      }
      fill_missing_sale_costs: {
        Args: { p_business_id: string }
        Returns: number
      }
      log_reminder: {
        Args: {
          p_business_id: string
          p_channel: string
          p_client_id: string
          p_keys: string[]
          p_notes: string
          p_sale_ids: string[]
        }
        Returns: string
      }
      get_my_unit: {
        Args: never
        Returns: { accepted_at: string; leader_name: string }[]
      }
      get_unit_activity: {
        Args: { p_from: string }
        Returns: { joined_on: string | null; last_active_on: string | null; member_id: string; months: Json }[]
      }
      get_unit_invite: {
        Args: { p_token: string }
        Returns: { is_own: boolean; leader_name: string; member_name: string }[]
      }
      leave_unit: { Args: never; Returns: undefined }
      receive_supplier_order: {
        Args: { p_order_id: string; p_received_date: string }
        Returns: undefined
      }
      resolve_catalog_changes: {
        Args: { p_accept: boolean; p_business_id: string; p_product_ids: string[] }
        Returns: number
      }
      save_quote: {
        Args: {
          p_business_id: string
          p_client_id: string
          p_discount: number
          p_items: Json
          p_notes: string | null
          p_quote_date: string
          p_quote_id: string | null
          p_shipping_cost: number
          p_valid_until: string
        }
        Returns: string
      }
      import_supplier_order: {
        Args: {
          p_business_id: string
          p_company_number: string
          p_discount_percent: number
          p_items: Json
          p_notes: string | null
          p_order_date: string
          p_order_id: string
          p_received_date?: string | null
        }
        Returns: string
      }
      save_supplier_order: {
        Args: {
          p_business_id: string
          p_discount_percent: number
          p_items: Json
          p_notes: string | null
          p_order_date: string
          p_order_id: string | null
          p_received_date?: string | null
        }
        Returns: string
      }
      undo_supplier_order_receipt: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      submit_catalog_request: {
        Args: {
          p_expected_total: number
          p_items: Json
          p_name: string
          p_note: string | null
          p_phone: string
          p_request_id: string
          p_slug: string
        }
        Returns: number
      }
    }
    Enums: {
      collection_result:
        | "promised"
        | "paid"
        | "no_answer"
        | "refused"
        | "rescheduled"
        | "partial_payment"
        | "other"
      collection_type: "call" | "whatsapp" | "sms" | "visit" | "email" | "other"
      payment_method_type: "cash" | "transfer" | "card" | "other"
      reminder_type:
        | "birthday"
        | "collection"
        | "follow_up"
        | "meeting"
        | "custom"
      sale_status: "paid" | "partial" | "pending" | "overdue" | "cancelled"
      sale_type: "cash" | "credit"
      whatsapp_template_type:
        | "reminder_soft"
        | "reminder_due_day"
        | "reminder_overdue"
        | "payment_thanks"
        | "account_statement"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      collection_result: [
        "promised",
        "paid",
        "no_answer",
        "refused",
        "rescheduled",
        "partial_payment",
        "other",
      ],
      collection_type: ["call", "whatsapp", "sms", "visit", "email", "other"],
      payment_method_type: ["cash", "transfer", "card", "other"],
      reminder_type: [
        "birthday",
        "collection",
        "follow_up",
        "meeting",
        "custom",
      ],
      sale_status: ["paid", "partial", "pending", "overdue", "cancelled"],
      sale_type: ["cash", "credit"],
      whatsapp_template_type: [
        "reminder_soft",
        "reminder_due_day",
        "reminder_overdue",
        "payment_thanks",
        "account_statement",
      ],
    },
  },
} as const

// Aliases compatibles con el código existente (enums como uniones de literales)
export type SaleStatus = Database['public']['Enums']['sale_status']
export type PaymentMethod = Database['public']['Enums']['payment_method_type']
export type SaleType = Database['public']['Enums']['sale_type']
