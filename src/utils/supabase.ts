import { createClient } from "@supabase/supabase-js";
import { config } from "../config/index.js";

// Standard client for verifying JWT tokens and generic auth
export const supabase = createClient(config.supabase.url, config.supabase.anonKey);

// Admin client for bypassing RLS and direct administrative user creation/updates
export const supabaseAdmin = createClient(config.supabase.url, config.supabase.serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
