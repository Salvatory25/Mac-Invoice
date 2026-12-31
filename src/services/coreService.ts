import { supabase } from '@/lib/supabase';
import type {
  Business,
  BusinessSettings,
  Customer,
  Product,
  ProductCategory,
} from '@/types/database';

// --- CUSTOMERS ---
export async function listCustomers(businessId: string, includeArchived = false): Promise<Customer[]> {
  let query = supabase
    .from('customers')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });

  if (!includeArchived) {
    query = query.eq('is_archived', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as Customer[]) ?? [];
}

export async function getCustomer(businessId: string, customerId: string): Promise<Customer | null> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('business_id', businessId)
    .eq('id', customerId)
    .maybeSingle();
  if (error) throw error;
  return data as Customer | null;
}

export async function saveCustomer(
  businessId: string,
  payload: Partial<Customer>,
  customerId?: string
): Promise<Customer> {
  if (customerId) {
    const { data, error } = await supabase
      .from('customers')
      .update(payload)
      .eq('id', customerId)
      .eq('business_id', businessId)
      .select()
      .single();
    if (error) throw error;
    return data as Customer;
  }

  // Enforce plan entitlement before creating customer
  const { data: ent } = await supabase.rpc('check_subscription_entitlement', {
    p_business_id: businessId,
    p_resource: 'customers',
  });
  if (ent && ent.allowed === false) {
    throw new Error(
      `Customer limit reached on your ${ent.plan_name ?? 'current'} plan (${ent.current}/${ent.limit}). Upgrade your subscription to add more customers.`
    );
  }

  const { data, error } = await supabase
    .from('customers')
    .insert({ ...payload, business_id: businessId })
    .select()
    .single();
  if (error) throw error;
  return data as Customer;
}

export async function archiveCustomer(businessId: string, customerId: string, isArchived = true): Promise<void> {
  const { error } = await supabase
    .from('customers')
    .update({ is_archived: isArchived })
    .eq('id', customerId)
    .eq('business_id', businessId);
  if (error) throw error;
}

// --- PRODUCTS & SERVICES ---
export async function listProductCategories(businessId: string): Promise<ProductCategory[]> {
  const { data, error } = await supabase
    .from('product_categories')
    .select('*')
    .eq('business_id', businessId)
    .order('name');
  if (error) throw error;
  return (data as ProductCategory[]) ?? [];
}

export async function createProductCategory(
  businessId: string,
  name: string,
  description?: string
): Promise<ProductCategory> {
  const { data, error } = await supabase
    .from('product_categories')
    .insert({ business_id: businessId, name: name.trim(), description: description || null })
    .select()
    .single();
  if (error) throw error;
  return data as ProductCategory;
}

export async function listProducts(businessId: string, includeInactive = false): Promise<Product[]> {
  let query = supabase
    .from('products')
    .select('*, category:product_categories(*)')
    .eq('business_id', businessId)
    .order('name');

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as Product[]) ?? [];
}

export async function saveProduct(
  businessId: string,
  payload: Partial<Product>,
  productId?: string
): Promise<Product> {
  if (productId) {
    const { data, error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', productId)
      .eq('business_id', businessId)
      .select('*, category:product_categories(*)')
      .single();
    if (error) throw error;
    return data as Product;
  }

  const { data, error } = await supabase
    .from('products')
    .insert({ ...payload, business_id: businessId })
    .select('*, category:product_categories(*)')
    .single();
  if (error) throw error;
  return data as Product;
}

// --- BUSINESS PROFILE & SETTINGS ---
export async function updateBusinessProfile(
  businessId: string,
  payload: Partial<Business>
): Promise<Business> {
  const { data, error } = await supabase
    .from('businesses')
    .update(payload)
    .eq('id', businessId)
    .select()
    .single();
  if (error) throw error;
  return data as Business;
}

export async function updateBusinessSettings(
  businessId: string,
  payload: Partial<BusinessSettings>
): Promise<BusinessSettings> {
  const { data, error } = await supabase
    .from('business_settings')
    .update(payload)
    .eq('business_id', businessId)
    .select()
    .single();
  if (error) throw error;
  return data as BusinessSettings;
}

export async function uploadBusinessLogo(businessId: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const filePath = `${businessId}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('business-assets').upload(filePath, file, {
    upsert: true,
    contentType: file.type,
  });
  if (error) throw error;
  const { data } = supabase.storage.from('business-assets').getPublicUrl(filePath);
  return data.publicUrl;
}
