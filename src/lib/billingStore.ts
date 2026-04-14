import { supabase } from '@/integrations/supabase/client';

// ──── Types ────

export interface FeeStructure {
  id: string;
  class_id: string;
  fee_type: string;
  amount: number;
  frequency: string;
  academic_year: string;
  is_active: boolean;
  created_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  student_id: string;
  student_name: string;
  class_id: string;
  billing_period: string;
  subtotal: number;
  discount_amount: number;
  fine_amount: number;
  net_amount: number;
  paid_amount: number;
  status: string;
  due_date: string;
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  fee_type: string;
  amount: number;
}

export interface Payment {
  id: string;
  payment_number: string;
  student_id: string;
  invoice_id: string | null;
  student_name: string;
  class_id: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  transaction_reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface Discount {
  id: string;
  student_id: string;
  discount_type: string;
  value: number;
  is_percentage: boolean;
  reason: string | null;
  academic_year: string;
  is_active: boolean;
}

export interface Fine {
  id: string;
  student_id: string;
  fine_type: string;
  amount: number;
  reason: string | null;
  is_paid: boolean;
  created_at: string;
}

// ──── Fee Structures ────

export async function getFeeStructures(classId?: string) {
  let query = supabase.from('fee_structures').select('*').eq('is_active', true).order('class_id');
  if (classId) query = query.eq('class_id', classId);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as FeeStructure[];
}

export async function createFeeStructure(fs: Omit<FeeStructure, 'id' | 'created_at'>) {
  const { data, error } = await supabase.from('fee_structures').insert(fs as any).select().single();
  if (error) throw error;
  return data as FeeStructure;
}

export async function updateFeeStructure(id: string, updates: Partial<FeeStructure>) {
  const { error } = await supabase.from('fee_structures').update(updates as any).eq('id', id);
  if (error) throw error;
}

export async function deleteFeeStructure(id: string) {
  const { error } = await supabase.from('fee_structures').delete().eq('id', id);
  if (error) throw error;
}

// ──── Invoices ────

export async function getInvoices(filters?: { student_id?: string; status?: string; class_id?: string }) {
  let query = supabase.from('invoices').select('*').order('created_at', { ascending: false });
  if (filters?.student_id) query = query.eq('student_id', filters.student_id);
  if (filters?.status) query = query.eq('status', filters.status);
  if (filters?.class_id) query = query.eq('class_id', filters.class_id);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Invoice[];
}

export async function getInvoiceItems(invoiceId: string) {
  const { data, error } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoiceId);
  if (error) throw error;
  return (data || []) as InvoiceItem[];
}

function generateInvoiceNumber() {
  const now = new Date();
  return `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
}

export async function createInvoice(
  studentId: string,
  studentName: string,
  classId: string,
  billingPeriod: string,
  dueDate: string,
  items: { fee_type: string; amount: number }[],
  discountAmount: number = 0,
  fineAmount: number = 0
) {
  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  const netAmount = subtotal - discountAmount + fineAmount;
  const invoiceNumber = generateInvoiceNumber();

  const { data: invoice, error } = await supabase.from('invoices').insert({
    invoice_number: invoiceNumber,
    student_id: studentId,
    student_name: studentName,
    class_id: classId,
    billing_period: billingPeriod,
    subtotal,
    discount_amount: discountAmount,
    fine_amount: fineAmount,
    net_amount: netAmount,
    paid_amount: 0,
    status: 'unpaid',
    due_date: dueDate,
  } as any).select().single();

  if (error) throw error;

  if (items.length > 0) {
    const { error: itemsError } = await supabase.from('invoice_items').insert(
      items.map(i => ({ invoice_id: (invoice as any).id, fee_type: i.fee_type, amount: i.amount })) as any
    );
    if (itemsError) throw itemsError;
  }

  return invoice as Invoice;
}

// ──── Payments ────

function generatePaymentNumber() {
  const now = new Date();
  return `PAY-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
}

export async function getPayments(filters?: { student_id?: string; invoice_id?: string }) {
  let query = supabase.from('payments').select('*').order('created_at', { ascending: false });
  if (filters?.student_id) query = query.eq('student_id', filters.student_id);
  if (filters?.invoice_id) query = query.eq('invoice_id', filters.invoice_id);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Payment[];
}

export async function recordPayment(payment: {
  student_id: string;
  invoice_id?: string;
  student_name: string;
  class_id: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  transaction_reference?: string;
  notes?: string;
}) {
  const paymentNumber = generatePaymentNumber();
  const { data, error } = await supabase.from('payments').insert({
    ...payment,
    payment_number: paymentNumber,
  } as any).select().single();
  if (error) throw error;

  // Update invoice paid_amount and status if linked
  if (payment.invoice_id) {
    const { data: inv } = await supabase.from('invoices').select('*').eq('id', payment.invoice_id).single();
    if (inv) {
      const newPaid = (inv as any).paid_amount + payment.amount;
      const netAmount = (inv as any).net_amount;
      const newStatus = newPaid >= netAmount ? 'paid' : 'partial';
      await supabase.from('invoices').update({ paid_amount: newPaid, status: newStatus } as any).eq('id', payment.invoice_id);
    }
  }

  return data as Payment;
}

// ──── Discounts ────

export async function getDiscounts(studentId?: string) {
  let query = supabase.from('discounts').select('*').order('created_at', { ascending: false });
  if (studentId) query = query.eq('student_id', studentId);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Discount[];
}

export async function createDiscount(discount: Omit<Discount, 'id'>) {
  const { data, error } = await supabase.from('discounts').insert(discount as any).select().single();
  if (error) throw error;
  return data as Discount;
}

// ──── Fines ────

export async function getFines(studentId?: string) {
  let query = supabase.from('fines').select('*').order('created_at', { ascending: false });
  if (studentId) query = query.eq('student_id', studentId);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Fine[];
}

export async function createFine(fine: Omit<Fine, 'id' | 'created_at'>) {
  const { data, error } = await supabase.from('fines').insert(fine as any).select().single();
  if (error) throw error;
  return data as Fine;
}

// ──── Dashboard Stats ────

export async function getBillingStats() {
  const [invoicesRes, paymentsRes] = await Promise.all([
    supabase.from('invoices').select('*'),
    supabase.from('payments').select('*'),
  ]);

  const invoices = (invoicesRes.data || []) as Invoice[];
  const payments = (paymentsRes.data || []) as Payment[];

  const today = new Date().toISOString().split('T')[0];
  const currentMonth = today.substring(0, 7);

  const totalCollected = payments.reduce((s, p) => s + Number(p.amount), 0);
  const pendingFees = invoices.filter(i => i.status !== 'paid').reduce((s, i) => s + (Number(i.net_amount) - Number(i.paid_amount)), 0);
  const todayPayments = payments.filter(p => p.payment_date === today).reduce((s, p) => s + Number(p.amount), 0);
  const monthlyRevenue = payments.filter(p => p.payment_date.startsWith(currentMonth)).reduce((s, p) => s + Number(p.amount), 0);
  const defaultersCount = invoices.filter(i => i.status === 'unpaid' && i.due_date < today).length;

  return { totalCollected, pendingFees, todayPayments, monthlyRevenue, defaultersCount, totalInvoices: invoices.length };
}
