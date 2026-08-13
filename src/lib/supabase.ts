import { createClient } from '@supabase/supabase-js';

// نفس بيانات مشروع Supabase المستخدمة في تطبيق الموبايل بالظبط -
// عشان الموقع والتطبيق يشتغلوا على نفس قاعدة البيانات ونفس لوحة التحكم
const SUPABASE_URL = 'https://xcryzdoxyjvslagtifzf.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhjcnl6ZG94eWp2c2xhZ3RpZnpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwMDY1NTYsImV4cCI6MjA5OTU4MjU1Nn0.UfrWm88uQUxDzv87N0TvG9w5k9Fwnefiovh793MpuPI';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});
