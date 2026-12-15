import {
  ShieldCheck, House, GraduationCap, Laptop, Plane, Store, Star, Wallet,
  UtensilsCrossed, Bus, Smartphone, Receipt, ShoppingBag, PartyPopper, Heart, Ellipsis,
  Landmark, CreditCard, Hash, Briefcase, Zap, BookOpen, type LucideIcon,
} from 'lucide-react';
import type { Freq, Income, PocketCat, Source, SpendCat } from '../store/types';

export const FIRST_MIN = 2000;   // PRD: start with as little as ₦2,000
export const MIN = 100;
export const MAX = 5_000_000;
export const OTP = '482913';     // demo verification code
export const FREE_WITHDRAWALS = 3;

export const CATS: Record<PocketCat, { label: string; icon: LucideIcon; suggest: string }> = {
  emergency: { label: 'Emergency', icon: ShieldCheck, suggest: 'Emergency fund' },
  rent: { label: 'Rent', icon: House, suggest: 'Rent' },
  education: { label: 'Education', icon: GraduationCap, suggest: 'School fees' },
  gadget: { label: 'Gadget', icon: Laptop, suggest: 'New laptop' },
  travel: { label: 'Travel', icon: Plane, suggest: 'Trip' },
  business: { label: 'Business', icon: Store, suggest: 'Restock fund' },
  other: { label: 'Other', icon: Star, suggest: '' },
  flex: { label: 'Flex', icon: Wallet, suggest: 'Flex pocket' },
};

export const FREQ: Record<Freq, { label: string; days: number; unit: string }> = {
  daily: { label: 'Daily', days: 1, unit: 'day' },
  weekly: { label: 'Weekly', days: 7, unit: 'week' },
  monthly: { label: 'Monthly', days: 30.44, unit: 'month' },
};

export const SOURCES: Record<Source, { label: string; icon: LucideIcon; sub: string }> = {
  bank: { label: 'Bank transfer', icon: Landmark, sub: 'From your bank app' },
  card: { label: 'Debit card', icon: CreditCard, sub: 'Card ending 4021 (demo)' },
  ussd: { label: 'USSD', icon: Hash, sub: 'Dial a short code' },
};

export const INCOME: Record<Income, { label: string; sub: string; icon: LucideIcon; freq: Freq }> = {
  salary: { label: 'Steady salary', sub: 'Paid the same amount each month', icon: Briefcase, freq: 'monthly' },
  irregular: { label: 'Irregular income', sub: 'Freelance or contract payments', icon: Zap, freq: 'weekly' },
  sales: { label: 'Daily sales', sub: 'I run a shop or business', icon: Store, freq: 'daily' },
  allowance: { label: 'Allowance', sub: 'Student or small regular support', icon: BookOpen, freq: 'weekly' },
};

export const SPEND: Record<SpendCat, { label: string; icon: LucideIcon }> = {
  food: { label: 'Food', icon: UtensilsCrossed },
  transport: { label: 'Transport', icon: Bus },
  data: { label: 'Data and airtime', icon: Smartphone },
  bills: { label: 'Bills', icon: Receipt },
  shopping: { label: 'Shopping', icon: ShoppingBag },
  fun: { label: 'Fun', icon: PartyPopper },
  family: { label: 'Family', icon: Heart },
  other: { label: 'Other', icon: Ellipsis },
};
