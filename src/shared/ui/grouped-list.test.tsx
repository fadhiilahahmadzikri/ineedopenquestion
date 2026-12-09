import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GroupedList, GroupedListItem, GroupedSection } from './grouped-list';

describe('GroupedSection and GroupedList Clerk tray composition', () => {
  it('places section heading inside the outer tray above a crisp nested inner card', () => {
    render(
      <GroupedSection title="Billing configuration" description="Manage recurring billing.">
        <GroupedList>
          <GroupedListItem>Row content</GroupedListItem>
        </GroupedList>
      </GroupedSection>,
    );

    const section = document.querySelector('[data-slot="grouped-section"]');
    const list = document.querySelector('[data-slot="grouped-list"]');
    expect(section).not.toBeNull();
    expect(list).not.toBeNull();

    expect(section?.className).toContain('bg-surface-tray');
    expect(section?.className).toContain('rounded-2xl');
    expect(screen.getByRole('heading', { name: 'Billing configuration' })).toBeInTheDocument();

    expect(list?.className).toContain('bg-card');
    expect(list?.className).toContain('rounded-xl');
    expect(list?.className).not.toContain('bg-surface-tray');
  });

  it('retains outer tray shell when GroupedList renders standalone', () => {
    render(
      <GroupedList>
        <GroupedListItem>Standalone row</GroupedListItem>
      </GroupedList>,
    );

    const list = document.querySelector('[data-slot="grouped-list"]');
    expect(list?.className).toContain('bg-surface-tray');
    expect(list?.className).toContain('rounded-2xl');
  });
});
