import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceKey?: string;
}

const CONFIG_KEY = 'dnl_supabase_config';

// Default Supabase configuration provided by the user for automatic sync
const DEFAULT_CONFIG: SupabaseConfig = {
  supabaseUrl: 'https://mmxvzjpibfslswkskjkf.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1teHZ6anBpYmZzbHN3a3NramtmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2NjUxODksImV4cCI6MjEwMDI0MTE4OX0.8GkPx2-XzAAnKUEDBY_LSddF-W_Ziqtg7BeBrv9yKAw',
  supabaseServiceKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1teHZ6anBpYmZzbHN3a3NramtmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDY2NTE4OSwiZXhwIjoyMTAwMjQxMTg5fQ.hVPBuJL_Az9QmaQzkk96iqOo7YEQoKE-6BNX_pu3xNA'
};

// Load stored config or use default hardcoded values
export function getSavedSupabaseConfig(): SupabaseConfig {
  const stored = localStorage.getItem(CONFIG_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed === 'object' && parsed.supabaseUrl && (parsed.supabaseAnonKey || parsed.supabaseServiceKey)) {
        return parsed;
      }
    } catch {
      return DEFAULT_CONFIG;
    }
  }
  return DEFAULT_CONFIG;
}

// Save config to local storage
export function saveSupabaseConfig(config: SupabaseConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

// Remove config from local storage
export function clearSupabaseConfig() {
  localStorage.removeItem(CONFIG_KEY);
}

// Lazy client initializer
let supabaseClientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  const config = getSavedSupabaseConfig();
  if (!config) {
    throw new Error('Supabase is not configured yet. Please configure it in Settings.');
  }

  if (!supabaseClientInstance) {
    // Prefer Service Role Key if provided for administrative tasks and bypassing RLS
    const keyToUse = config.supabaseServiceKey || config.supabaseAnonKey;
    supabaseClientInstance = createClient(config.supabaseUrl, keyToUse);
  }
  return supabaseClientInstance;
}

// Reset client instance when credentials change
export function resetSupabaseClient() {
  supabaseClientInstance = null;
}

/**
 * Local Tombstone Helpers for robust offline/cloud deletion tracking
 */
export function recordLocalTombstone(colName: string, id: string, extraKeys?: string[]): void {
  try {
    const key = `deleted_tombstones_${colName}`;
    const raw = localStorage.getItem(key);
    const tombstones = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    if (id) {
      tombstones[id] = { id, isDeleted: true, updatedAt: now };
    }
    localStorage.setItem(key, JSON.stringify(tombstones));
  } catch (err) {
    console.warn(`Error recording local tombstone for ${colName}/${id}:`, err);
  }
}

export function removeLocalTombstone(colName: string, id: string, extraKeys?: string[]): void {
  try {
    const key = `deleted_tombstones_${colName}`;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const tombstones = JSON.parse(raw);
    if (id) {
      delete tombstones[id];
    }
    if (extraKeys && Array.isArray(extraKeys)) {
      extraKeys.forEach(k => {
        if (k && k.trim()) {
          delete tombstones[k.trim().toLowerCase()];
        }
      });
    }
    localStorage.setItem(key, JSON.stringify(tombstones));
  } catch (err) {
    console.warn(`Error removing local tombstone for ${colName}/${id}:`, err);
  }
}

export function getLocalTombstones(colName: string): Record<string, any> {
  try {
    const key = `deleted_tombstones_${colName}`;
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const tombstones = JSON.parse(raw);
    
    // Automatically clean up legacy non-ID tombstone keys (email:, phone:, name:)
    let cleaned = false;
    Object.keys(tombstones).forEach(k => {
      if (k.startsWith('email:') || k.startsWith('phone:') || k.startsWith('name:')) {
        delete tombstones[k];
        cleaned = true;
      }
    });
    if (cleaned) {
      localStorage.setItem(key, JSON.stringify(tombstones));
    }
    return tombstones;
  } catch {
    return {};
  }
}

export function isItemTombstoned(item: any, tombstones: Record<string, any>): boolean {
  if (!item) return false;
  if (item.isDeleted === true) return true;
  
  const id = String(item.id || item.code || item.uuid || item.resolvedAt || item.createdAt || '');
  if (id && tombstones[id] && tombstones[id].isDeleted) {
    const tombstoneTime = tombstones[id].updatedAt || 0;
    const itemTime = item.updatedAt || item.createdAt || 0;
    if (itemTime > tombstoneTime) {
      return false;
    }
    return true;
  }
  
  return false;
}

export async function fetchSupabaseSystemUsers(): Promise<any[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('dnl_sync_data')
      .select('id, data')
      .eq('collection', 'system_users');

    if (error) throw error;
    if (!data) return [];

    const cleanList: any[] = [];
    const seenIds = new Set<string>();

    data.forEach((row: any) => {
      const item = row.data;
      if (item && item.id && item.isDeleted !== true) {
        const idStr = String(item.id).trim();
        if (!seenIds.has(idStr)) {
          seenIds.add(idStr);
          cleanList.push(item);
        }
      }
    });

    // Overwrite local storage strictly with actual Supabase users
    localStorage.setItem('system_users', JSON.stringify(cleanList));
    // Remove legacy local tombstones for system_users to avoid phantom tombstones
    localStorage.removeItem('deleted_tombstones_system_users');

    return cleanList;
  } catch (err: any) {
    console.warn('Error fetching system users directly from Supabase:', err?.message || err);
    try {
      const raw = localStorage.getItem('system_users');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}

export function deduplicateSystemUsers(rawUsers: any[]): { cleanUsers: any[], duplicateIdsToDelete: string[] } {
  if (!Array.isArray(rawUsers)) return { cleanUsers: [], duplicateIdsToDelete: [] };
  
  const validUsers = rawUsers.filter(u => u && u.id && u.isDeleted !== true);

  // Sort descending by updatedAt / createdAt (most recent first)
  const sorted = [...validUsers].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

  const cleanUsers: any[] = [];
  const duplicateIdsToDelete: string[] = [];
  const seenIds = new Set<string>();

  sorted.forEach(u => {
    const idKey = String(u.id).trim();

    if (seenIds.has(idKey)) {
      duplicateIdsToDelete.push(idKey);
      return;
    }

    seenIds.add(idKey);
    cleanUsers.push(u);
  });

  return { cleanUsers, duplicateIdsToDelete };
}

// Direct Supabase functions for client-side architecture
export async function syncCollectionBidirectional(colName: string): Promise<any[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('dnl_sync_data')
      .select('data')
      .eq('collection', colName);
    
    if (error) throw error;
    return data?.map(d => d.data) || [];
  } catch (err: any) {
    console.warn('syncCollectionBidirectional notice:', err?.message || err);
    return [];
  }
}

export async function syncAllDataBidirectional(): Promise<{ success: boolean; data?: Record<string, any[]>; error?: string }> {
  try {
    const supabase = getSupabaseClient();
    let allRows: any[] = [];
    let page = 0;
    const pageSize = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from('dnl_sync_data')
        .select('collection, id, data')
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        if (page === 0) throw error;
        break;
      }

      if (data && data.length > 0) {
        allRows = allRows.concat(data);
        if (data.length < pageSize) {
          hasMore = false;
        } else {
          page++;
        }
      } else {
        hasMore = false;
      }
    }

    const grouped: Record<string, any[]> = {};
    allRows.forEach((row: any) => {
      if (!row || !row.collection) return;
      if (row.collection === 'system_config') {
        if (!grouped[row.collection]) grouped[row.collection] = [];
        grouped[row.collection].push({ id: row.id, data: row.data });
      } else {
        if (!grouped[row.collection]) grouped[row.collection] = [];
        grouped[row.collection].push(row.data);
      }
    });

    return { success: true, data: grouped };
  } catch (err: any) {
    console.warn('Direct sync fetch-all notice:', err?.message || err);
    return { success: false, error: err?.message || 'فشلت المزامنة' };
  }
}

export async function fetchAllSupabaseCollections() {
  return syncAllDataBidirectional();
}

export async function autoCreateSupabaseTable(): Promise<{ success: boolean; message: string }> {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('dnl_sync_data').select('collection').limit(1);
    
    if (error) {
      if (error.code === '42P01' || error.message.includes('does not exist')) {
        return { success: false, message: 'الجدول dnl_sync_data غير موجود. يرجى إنشاؤه من SQL Editor.' };
      }
      throw error;
    }
    return { success: true, message: 'الجدول موجود وصالح.' };
  } catch (err: any) {
    return { success: false, message: err.message };
  }
}

export async function uploadLocalDataToSupabase(onProgress?: (msg: string) => void): Promise<void> {
  if (onProgress) onProgress('جاري الرفع...');
}

export async function downloadDataFromSupabase(onProgress?: (msg: string) => void): Promise<void> {
  if (onProgress) onProgress('جاري التحميل...');
}

export async function saveSupabaseDoc(colName: string, item: any): Promise<void> {
  if (!item || item.isEmpty === true) return;
  const id = String(item.id || item.code || item.uuid || item.resolvedAt || item.createdAt || '');
  if (!id) return;

  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('dnl_sync_data')
      .upsert(
        {
          collection: colName,
          id: id,
          data: item,
          updated_at: Date.now()
        },
        { onConflict: 'collection,id' }
      );
    if (error) throw error;
  } catch (err: any) {
    console.warn('Direct upsert notice:', err?.message || err);
  }
}

export async function deleteSupabaseDoc(colName: string, id: string): Promise<void> {
  if (!id) return;
  recordLocalTombstone(colName, id);
  try {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('dnl_sync_data')
      .upsert(
        {
          collection: colName,
          id: id,
          data: { id, isDeleted: true, updatedAt: Date.now() },
          updated_at: Date.now()
        },
        { onConflict: 'collection,id' }
      );
    if (error) throw error;
  } catch (err: any) {
    console.warn('Direct delete notice:', err?.message || err);
  }
}

export function getDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'هاتف / جهاز غير معروف';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) {
    const modelMatch = ua.match(/;\s*([^;]+)\s+Build\//i);
    if (modelMatch && modelMatch[1]) {
      const rawModel = modelMatch[1].replace(/Build\/.*/i, '').trim();
      if (rawModel) return `Android (${rawModel})`;
    }
    return 'هاتف Android';
  }
  if (/iphone/i.test(ua)) return 'هاتف iPhone';
  if (/ipad/i.test(ua)) return 'جهاز iPad';
  if (/windows/i.test(ua)) return 'كمبيوتر Windows';
  if (/macintosh|mac os x/i.test(ua)) return 'كمبيوتر Mac';
  if (/linux/i.test(ua)) return 'جهاز Linux';
  return 'هاتف / جهاز آخر';
}

export function recordGlobalActivityLog(action: string, details: string, previousData?: string, newData?: string, customDeviceInfo?: string): void {
  try {
    const operator = localStorage.getItem('active_operator') || 'المدير';
    const deviceInfo = customDeviceInfo || getDeviceSummary();
    const newLog = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      action,
      details,
      previousData,
      newData,
      operator,
      deviceInfo,
      createdAt: Date.now()
    };
    const raw = localStorage.getItem('activityLogs');
    const logs = raw ? JSON.parse(raw) : [];
    localStorage.setItem('activityLogs', JSON.stringify([newLog, ...logs]));
    saveSupabaseDoc('activityLogs', newLog).catch(() => {});
    window.dispatchEvent(new Event('activity_log_updated'));
  } catch (err) {
    console.warn('Error recording global activity log:', err);
  }
}

export async function deleteSupabaseUser(id?: string): Promise<void> {
  if (!id) return;
  try {
    const supabase = getSupabaseClient();
    await supabase.from('dnl_sync_data').delete().eq('collection', 'system_users').eq('id', id);
  } catch (err: any) {
    console.warn('Direct deleteSupabaseUser notice:', err?.message || err);
  }
}

/**
 * Real-time listener setup for all collections to propagate changes instantly across devices
 */
export function setupRealtimeListeners(
  onUpdate: (colName: string, items: any[]) => void,
  onStatusChange?: (status: 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'CLOSED' | 'TIMED_OUT') => void
): () => void {
  let channel: any = null;
  try {
    const supabase = getSupabaseClient();
    if (!supabase) return () => {};

    // Use a unique channel name to avoid conflict if listeners are re-initialized rapidly
    const channelName = `dnl_realtime_${Math.random().toString(36).substring(7)}`;
    
    console.log('Setting up realtime listener on channel:', channelName);

    channel = supabase
      .channel(channelName)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'dnl_sync_data' 
      }, async (payload) => {
        console.log('Realtime change received:', payload.eventType, payload.table);
        const row = (payload.new as any) || (payload.old as any);
        const colName = row?.collection;
        if (!colName) return;

        // When a change occurs, fetch the latest state for that collection
        let res = await supabase
          .from('dnl_sync_data')
          .select('id, data')
          .eq('collection', colName);

        if (res.error) {
          // Retry once after 500ms if initial query failed
          await new Promise(r => setTimeout(r, 500));
          res = await supabase
            .from('dnl_sync_data')
            .select('id, data')
            .eq('collection', colName);
        }

        if (!res.error && res.data) {
          console.log(`Updating collection ${colName} with ${res.data.length} items`);
          if (colName === 'system_config') {
            onUpdate(colName, res.data); 
          } else {
            onUpdate(colName, res.data.map(d => d.data));
          }
        } else if (res.error) {
          console.warn(`Could not fetch updated collection ${colName}:`, res.error?.message || res.error);
        }
      });

    // Subscribe AFTER setting up .on() callbacks
    channel.subscribe((status: string) => {
      console.log(`Realtime status change: ${status} for channel ${channelName}`);
      if (onStatusChange) onStatusChange(status as any);
      
      if (status === 'SUBSCRIBED') {
        console.log('Successfully subscribed to realtime changes');
      } else if (status === 'CLOSED') {
        console.warn('Realtime channel closed');
      } else if (status === 'CHANNEL_ERROR') {
        console.warn('Realtime channel error - Check if Realtime is enabled for dnl_sync_data table');
      } else if (status === 'TIMED_OUT') {
        console.warn('Realtime channel timed out');
      }
    });

    return () => {
      if (channel) {
        console.log('Cleaning up realtime channel:', channelName);
        supabase.removeChannel(channel).catch(err => {
          console.warn('Error removing realtime channel:', err);
        });
      }
    };
  } catch (err) {
    console.error('Realtime setup error:', err);
    return () => {};
  }
}
