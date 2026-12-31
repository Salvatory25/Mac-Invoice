import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '@/pages/public/HomePage';
import { Button } from '@/components/ui/Button';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';

describe('UI Components & Public Marketing Pages', () => {
  it('renders Button with loading state disabled', () => {
    render(<Button loading>Saving</Button>);
    const btn = screen.getByRole('button', { name: /saving/i });
    expect(btn).toBeDisabled();
  });

  it('maps financial statuses to appropriate Badge variants', () => {
    expect(statusBadgeVariant('paid')).toBe('success');
    expect(statusBadgeVariant('overdue')).toBe('danger');
    expect(statusBadgeVariant('partially_paid')).toBe('warning');
    expect(statusBadgeVariant('sent')).toBe('info');
    render(<Badge variant="success">Paid</Badge>);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('renders Mac-Invoice HomePage hero and primary call-to-action', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { name: /save your time/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start 14-day free trial/i })).toBeInTheDocument();
  });
});
