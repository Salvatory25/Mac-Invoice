import { describe, expect, it } from 'vitest';
import { roleHasPermission } from '@/lib/permissions';

describe('Role-Based Access Control (RBAC) Matrix', () => {
  it('grants Business Owner full subscription and team management permissions', () => {
    expect(roleHasPermission('owner', 'subscription.manage')).toBe(true);
    expect(roleHasPermission('owner', 'team.manage')).toBe(true);
    expect(roleHasPermission('owner', 'payments.refund')).toBe(true);
  });

  it('prevents Administrator from modifying SaaS subscription billing', () => {
    expect(roleHasPermission('admin', 'team.manage')).toBe(true);
    expect(roleHasPermission('admin', 'subscription.view')).toBe(true);
    expect(roleHasPermission('admin', 'subscription.manage')).toBe(false);
  });

  it('restricts Sales Staff from subscription settings, expenses, and refunds', () => {
    expect(roleHasPermission('sales', 'customers.manage')).toBe(true);
    expect(roleHasPermission('sales', 'quotations.manage')).toBe(true);
    expect(roleHasPermission('sales', 'invoices.create')).toBe(true);
    expect(roleHasPermission('sales', 'subscription.manage')).toBe(false);
    expect(roleHasPermission('sales', 'payments.refund')).toBe(false);
    expect(roleHasPermission('sales', 'expenses.manage')).toBe(false);
  });

  it('allows Accountant to manage payments, expenses, credit notes, and reports', () => {
    expect(roleHasPermission('accountant', 'payments.record')).toBe(true);
    expect(roleHasPermission('accountant', 'payments.refund')).toBe(true);
    expect(roleHasPermission('accountant', 'expenses.manage')).toBe(true);
    expect(roleHasPermission('accountant', 'reports.export')).toBe(true);
    expect(roleHasPermission('accountant', 'team.manage')).toBe(false);
  });

  it('keeps Viewer strictly read-only', () => {
    expect(roleHasPermission('viewer', 'dashboard.view')).toBe(true);
    expect(roleHasPermission('viewer', 'invoices.view')).toBe(true);
    expect(roleHasPermission('viewer', 'reports.view')).toBe(true);
    expect(roleHasPermission('viewer', 'invoices.create')).toBe(false);
    expect(roleHasPermission('viewer', 'payments.record')).toBe(false);
    expect(roleHasPermission('viewer', 'customers.manage')).toBe(false);
    expect(roleHasPermission('viewer', 'settings.manage')).toBe(false);
  });

  it('denies all permissions when role is null or undefined', () => {
    expect(roleHasPermission(null, 'dashboard.view')).toBe(false);
    expect(roleHasPermission(undefined, 'invoices.view')).toBe(false);
  });
});
