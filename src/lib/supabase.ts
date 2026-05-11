import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error('VITE_SUPABASE_URL is not defined');
}

if (!supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_ANON_KEY is not defined');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
    flowType: 'pkce',
  },
});

export const SUPABASE_URL = supabaseUrl;
export const SUPABASE_KEY_PREFIX = (supabaseAnonKey || '').slice(0, 18);

export type Profile = {
  id: string;
  company_name: string;
  contact_name: string;
  phone: string;
  email: string;
  role: 'admin' | 'user' | 'logistics' | 'warehouse';
  position?: string;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  name: string;
  created_at: string;
};

export type Product = {
  id: string;
  code_bora: string;
  name: string;
  unit: string;
  category_id: string | null;
  code_sv: string | null;
  name_sv: string | null;
  created_at: string;
};

export type LogisticsContact = {
  id: string;
  name: string;
  title: string;
  phone: string;
  email: string;
  sort_order: number;
  created_at: string;
};

export type OrderItemCheck = {
  id: string;
  order_id: string;
  item_index: number;
  item_code: string;
  warehouse_status: 'Непроверено' | 'Налично в склада' | 'За поръчка';
  checked_by: string | null;
  checked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CartItem = Product & {
  quantity: number;
};

export type OrderDetails = {
  direction: string;
  applicantFullName: string;
  applicantPosition: string;
  technicalContact: string;
  receivingContact: string;
  projectNameOrNumber: string;
  requestType: 'delivery' | 'quote';
  desiredDate: string;
  deliveryAddress: string;
  additionalNotes: string;
};

export type OrderItem = {
  code: string;
  name: string;
  unit: string;
  quantity: number;
};

export type Order = {
  id: string;
  user_id: string;
  company_name: string;
  email: string;
  phone: string;
  direction: string;
  applicant_full_name: string;
  applicant_position: string;
  technical_contact: string;
  receiving_contact: string;
  project_name_or_number: string;
  request_type: 'delivery' | 'quote';
  desired_date: string;
  delivery_address: string;
  additional_notes: string;
  assigned_to: string | null;
  delivery_date: string | null;
  payment_terms: string;
  supplier_company: string;
  actual_delivery_date: string | null;
  items: OrderItem[];
  status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'Заявена към доставчик' | 'Доставена' | 'Приключена';
  created_at: string;
  updated_at: string;
};

export type OrderStatusHistory = {
  id: string;
  order_id: string;
  from_status: string;
  to_status: string;
  changed_by: string | null;
  changed_by_name: string;
  changed_at: string;
  note: string;
};
