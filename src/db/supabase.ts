import { createClient } from "@supabase/supabase-js";

// Look for Supabase credentials across all common Vercel/Vite prefixes
const supabaseUrl = 
  import.meta.env.VITE_SUPABASE_URL || 
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL || 
  import.meta.env.SUPABASE_URL || 
  '';

const supabaseAnonKey = 
  import.meta.env.VITE_SUPABASE_ANON_KEY || 
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 
  import.meta.env.SUPABASE_ANON_KEY || 
  '';

let warnedMissingSupabase = false;

const createMockQueryBuilder = (isMutation = false): any => {
  if (!warnedMissingSupabase) {
    warnedMissingSupabase = true;
    console.warn('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to connect a backend.');
  }
  let expectSingle = false;
  let mutation = isMutation;

  const builder: any = new Proxy(
    () => builder,
    {
      get(_target, prop) {
        if (prop === 'then') {
          const result = mutation
            ? { data: null, error: new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.") }
            : { data: expectSingle ? null : [], error: null, count: 0 };
          return (resolve: (value: any) => any) => Promise.resolve(result).then(resolve);
        }
        if (prop === 'catch') {
          const result = mutation
            ? { data: null, error: new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.") }
            : { data: expectSingle ? null : [], error: null, count: 0 };
          return (reject: (reason?: any) => any) => Promise.resolve(result).catch(reject);
        }
        if (prop === 'single' || prop === 'maybeSingle') {
          return () => {
            expectSingle = true;
            return builder;
          };
        }
        if (prop === 'insert' || prop === 'update' || prop === 'upsert' || prop === 'delete') {
          return () => {
            mutation = true;
            return builder;
          };
        }
        return () => builder;
      },
      apply() {
        return builder;
      },
    }
  );
  return builder;
};

// Create the client ONLY if URL is available to prevent immediate crashes
// If not available, we use a safe chainable mock so the UI boots cleanly
export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : new Proxy({} as any, {
      get: function(_target, prop) {
        if (prop === 'auth') {
          return {
            getSession: () => Promise.resolve({ data: { session: null }, error: null }),
            getUser: () => Promise.resolve({ data: { user: null }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
            signInWithPassword: () => Promise.resolve({ data: { user: null, session: null }, error: new Error("Supabase is not configured.") }),
            signUp: () => Promise.resolve({ data: { user: null, session: null }, error: new Error("Supabase is not configured.") }),
            signOut: () => Promise.resolve({ error: null }),
          };
        }
        if (prop === 'channel') {
          return () => ({
            on: function() { return this; },
            subscribe: function() { return this; },
            unsubscribe: () => Promise.resolve('ok'),
          });
        }
        if (prop === 'removeChannel') {
          return () => Promise.resolve('ok');
        }
        if (prop === 'storage') {
          return {
            from: () => ({
              upload: () => Promise.resolve({ data: null, error: new Error("Supabase is not configured.") }),
              getPublicUrl: () => ({ data: { publicUrl: '' } }),
            }),
          };
        }
        if (prop === 'rpc') {
          return () => createMockQueryBuilder(true);
        }
        return () => createMockQueryBuilder(false);
      }
    });
