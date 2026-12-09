import { createClient, SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../../supabase-config.json' with { type: 'json' };

const supabaseUrl = process.env.SUPABASE_URL || supabaseConfig.url;
const supabasePublishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY || supabaseConfig.publishableKey;

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabasePublishableKey) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return client;
}

export interface SupabaseAppointmentRow {
  id: number;
  booking_code: string;
  sample_code: string;
  lab_id: number;
  lab_name: string;
  service_id: number | null;
  service_name: string;
  farmer_name: string;
  mobile_number: string;
  village_district: string;
  farm_location: string;
  land_area: string;
  current_crop: string;
  preferred_crop: string;
  price_inr: number;
  appointment_date: string;
  time_slot: string;
  sample_count: number;
  collection_type: string;
  instructions: string;
  status: string;
  rejection_reason: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseAppointmentPayload {
  bookingCode: string;
  sampleCode: string;
  labId: number;
  labName: string;
  serviceId: number | null;
  serviceName: string;
  farmerName: string;
  mobileNumber: string;
  villageDistrict: string;
  farmLocation: string;
  landArea: string;
  currentCrop: string;
  preferredCrop: string;
  priceInr: number;
  appointmentDate: string;
  timeSlot: string;
  sampleCount: number;
  collectionType: string;
  instructions: string;
  status: string;
}

export interface SupabaseSyncResult {
  synced: boolean;
  code?: string;
  error?: string;
}

export async function syncAppointmentToSupabase(
  payload: SupabaseAppointmentPayload
): Promise<SupabaseSyncResult> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { synced: false, code: 'NOT_CONFIGURED', error: 'Supabase credentials are missing.' };
  }

  try {
    const { error } = await sb.from('appointments').insert({
      booking_code: payload.bookingCode,
      sample_code: payload.sampleCode,
      lab_id: payload.labId,
      lab_name: payload.labName,
      service_id: payload.serviceId,
      service_name: payload.serviceName,
      farmer_name: payload.farmerName,
      mobile_number: payload.mobileNumber,
      village_district: payload.villageDistrict,
      farm_location: payload.farmLocation,
      land_area: payload.landArea,
      current_crop: payload.currentCrop,
      preferred_crop: payload.preferredCrop,
      price_inr: payload.priceInr,
      appointment_date: payload.appointmentDate,
      time_slot: payload.timeSlot,
      sample_count: payload.sampleCount,
      collection_type: payload.collectionType,
      instructions: payload.instructions,
      status: payload.status,
    });

    if (error) {
      console.error('Supabase appointment insert error:', error.code, error.message);
      return {
        synced: false,
        code: error.code || 'SUPABASE_ERROR',
        error: error.message,
      };
    }

    return { synced: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error syncing with Supabase.';
    console.error('Supabase sync exception:', msg);
    return { synced: false, code: 'NETWORK_ERROR', error: msg };
  }
}

export async function fetchSupabaseAppointments(): Promise<{
  appointments: SupabaseAppointmentRow[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { appointments: [], error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await sb
      .from('appointments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return { appointments: [], error: error.message };
    }
    return { appointments: (data || []) as SupabaseAppointmentRow[] };
  } catch (err: unknown) {
    return {
      appointments: [],
      error: err instanceof Error ? err.message : 'Unable to fetch Supabase appointments.',
    };
  }
}

export interface SupabaseAppointmentUpdateInput {
  farmerName?: string;
  mobileNumber?: string;
  villageDistrict?: string;
  farmLocation?: string;
  landArea?: string;
  currentCrop?: string;
  preferredCrop?: string;
  serviceName?: string;
  priceInr?: number;
  appointmentDate?: string;
  timeSlot?: string;
  sampleCount?: number;
  collectionType?: string;
  instructions?: string;
  status?: string;
  rejectionReason?: string;
}

export async function updateSupabaseAppointment(
  bookingCode: string,
  updates: SupabaseAppointmentUpdateInput
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !bookingCode) {
    return { ok: false, error: 'Supabase not configured or missing booking code.' };
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.farmerName !== undefined) patch.farmer_name = updates.farmerName;
  if (updates.mobileNumber !== undefined) patch.mobile_number = updates.mobileNumber;
  if (updates.villageDistrict !== undefined) patch.village_district = updates.villageDistrict;
  if (updates.farmLocation !== undefined) patch.farm_location = updates.farmLocation;
  if (updates.landArea !== undefined) patch.land_area = updates.landArea;
  if (updates.currentCrop !== undefined) patch.current_crop = updates.currentCrop;
  if (updates.preferredCrop !== undefined) patch.preferred_crop = updates.preferredCrop;
  if (updates.serviceName !== undefined) patch.service_name = updates.serviceName;
  if (updates.priceInr !== undefined) patch.price_inr = updates.priceInr;
  if (updates.appointmentDate !== undefined) patch.appointment_date = updates.appointmentDate;
  if (updates.timeSlot !== undefined) patch.time_slot = updates.timeSlot;
  if (updates.sampleCount !== undefined) patch.sample_count = updates.sampleCount;
  if (updates.collectionType !== undefined) patch.collection_type = updates.collectionType;
  if (updates.instructions !== undefined) patch.instructions = updates.instructions;
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.rejectionReason !== undefined) patch.rejection_reason = updates.rejectionReason;

  try {
    const { error } = await sb
      .from('appointments')
      .update(patch)
      .eq('booking_code', bookingCode);

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to update Supabase appointment.',
    };
  }
}

export async function updateAppointmentStatusInSupabase(
  bookingCode: string,
  status: string,
  rejectionReason?: string
): Promise<void> {
  await updateSupabaseAppointment(bookingCode, {
    status,
    ...(rejectionReason !== undefined ? { rejectionReason } : {}),
  });
}

export async function checkSupabaseAppointmentsTable(): Promise<{
  connected: boolean;
  tableReady: boolean;
  projectId: string;
  code?: string;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      connected: false,
      tableReady: false,
      projectId: supabaseConfig.projectId,
      error: 'Supabase client is not configured.',
    };
  }

  try {
    const { error } = await sb.from('appointments').select('id').limit(1);
    if (error) {
      return {
        connected: true,
        tableReady: false,
        projectId: supabaseConfig.projectId,
        code: error.code,
        error: error.message,
      };
    }
    return {
      connected: true,
      tableReady: true,
      projectId: supabaseConfig.projectId,
    };
  } catch (err: unknown) {
    return {
      connected: false,
      tableReady: false,
      projectId: supabaseConfig.projectId,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}
