// ============================================================
// Syndicate Supply Co. — Database Types
// Mirrors the Supabase CLI-generated format for compatibility
// with @supabase/supabase-js v2 + TypeScript 6
// ============================================================

export type UserRole = 'admin' | 'staff' | 'customer'
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
export type ProductCategory = 'apparel' | 'skateboard' | 'accessories'
export type AssetType = 'image' | '3d-model'
export type PreviewType = 'outfit' | 'skateboard'

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          phone: string | null
          role: UserRole
          avatar_url: string | null
          address: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          phone?: string | null
          role?: UserRole
          avatar_url?: string | null
          address?: string | null
        }
        Update: {
          email?: string
          full_name?: string | null
          phone?: string | null
          role?: UserRole
          avatar_url?: string | null
          address?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: string
          name: string
          slug: string
          type: ProductCategory
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          type: ProductCategory
          description?: string | null
        }
        Update: {
          name?: string
          slug?: string
          type?: ProductCategory
          description?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          category_id: string
          base_price: number
          is_active: boolean
          has_3d_preview: boolean
          preview_type: PreviewType | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          category_id: string
          base_price: number
          is_active?: boolean
          has_3d_preview?: boolean
          preview_type?: PreviewType | null
        }
        Update: {
          name?: string
          slug?: string
          description?: string | null
          category_id?: string
          base_price?: number
          is_active?: boolean
          has_3d_preview?: boolean
          preview_type?: PreviewType | null
        }
        Relationships: []
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          sku: string
          size: string | null
          color: string | null
          color_hex: string | null
          additional_price: number
          stock_qty: number
          low_stock_threshold: number
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          sku: string
          size?: string | null
          color?: string | null
          color_hex?: string | null
          additional_price?: number
          stock_qty?: number
          low_stock_threshold?: number
        }
        Update: {
          sku?: string
          size?: string | null
          color?: string | null
          color_hex?: string | null
          additional_price?: number
          stock_qty?: number
          low_stock_threshold?: number
        }
        Relationships: []
      }
      product_assets: {
        Row: {
          id: string
          product_id: string
          type: AssetType
          url: string
          alt_text: string | null
          layer_slot: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          type?: AssetType
          url: string
          alt_text?: string | null
          layer_slot?: string | null
          sort_order?: number
        }
        Update: {
          type?: AssetType
          url?: string
          alt_text?: string | null
          layer_slot?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      orders: {
        Row: {
          id: string
          customer_id: string
          status: OrderStatus
          subtotal: number
          shipping_fee: number
          total: number
          payment_ref: string | null
          payment_method: string | null
          shipping_address: string
          shipping_city: string
          shipping_province: string
          shipping_zip: string
          contact_name: string
          contact_phone: string
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          customer_id: string
          status?: OrderStatus
          subtotal: number
          shipping_fee?: number
          total: number
          payment_ref?: string | null
          payment_method?: string | null
          shipping_address: string
          shipping_city: string
          shipping_province: string
          shipping_zip: string
          contact_name: string
          contact_phone: string
          notes?: string | null
        }
        Update: {
          status?: OrderStatus
          subtotal?: number
          shipping_fee?: number
          total?: number
          payment_ref?: string | null
          payment_method?: string | null
          shipping_address?: string
          shipping_city?: string
          shipping_province?: string
          shipping_zip?: string
          contact_name?: string
          contact_phone?: string
          notes?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          variant_id: string
          product_id: string
          product_name: string
          variant_label: string
          qty: number
          unit_price: number
          subtotal: number
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          variant_id: string
          product_id: string
          product_name: string
          variant_label: string
          qty: number
          unit_price: number
          subtotal: number
        }
        Update: {
          qty?: number
          unit_price?: number
          subtotal?: number
        }
        Relationships: []
      }
      stock_logs: {
        Row: {
          id: string
          variant_id: string
          change_qty: number
          reason: string
          order_id: string | null
          staff_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          variant_id: string
          change_qty: number
          reason: string
          order_id?: string | null
          staff_id?: string | null
        }
        Update: {
          change_qty?: number
          reason?: string
          order_id?: string | null
          staff_id?: string | null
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
      user_role: UserRole
      order_status: OrderStatus
      product_category: ProductCategory
      asset_type: AssetType
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// ============================================================
// Convenience type aliases (same shape as Table Rows)
// ============================================================
export type Profile        = Database['public']['Tables']['profiles']['Row']
export type Category       = Database['public']['Tables']['categories']['Row']
export type Product        = Database['public']['Tables']['products']['Row']
export type ProductVariant = Database['public']['Tables']['product_variants']['Row']
export type ProductAsset   = Database['public']['Tables']['product_assets']['Row']
export type Order          = Database['public']['Tables']['orders']['Row']
export type OrderItem      = Database['public']['Tables']['order_items']['Row']
export type StockLog       = Database['public']['Tables']['stock_logs']['Row']

// Joined / extended types
export type ProductWithDetails = Product & {
  category: Category
  variants: ProductVariant[]
  assets: ProductAsset[]
}

export type OrderWithItems = Order & {
  items: OrderItem[]
  customer: Profile
}

