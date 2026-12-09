/**
 * Supabase 客户端（统一入口）。
 * - 凭据来自环境变量（.env / Vercel 环境变量），绝不写死在源码中；
 * - 未配置时 isSupabaseConfigured() 返回 false，云端功能优雅降级，
 *   本地演示、制作器与单文件导出完全不受影响。
 */

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const SUPABASE_CONFIGURED = Boolean(url && key);

let client = null;

export function isSupabaseConfigured() {
  return SUPABASE_CONFIGURED;
}

export function getSupabase() {
  if (!SUPABASE_CONFIGURED) return null;
  if (!client) {
    client = createClient(url, key, {
      auth: { persistSession: false },
    });
  }
  return client;
}
