import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field, FieldDescription, FieldError, FieldLabel } from './field';

describe('FieldDescription revealOnFocus', () => {
  it('renders helper text only while child input is focused and valid', () => {
    const { rerender } = render(
      <Field data-invalid={false}>
        <FieldLabel htmlFor="test-field-input">Alamat Webhook</FieldLabel>
        <input id="test-field-input" type="url" />
        <FieldDescription revealOnFocus>Masukkan URL HTTPS yang valid.</FieldDescription>
      </Field>,
    );

    const input = screen.getByLabelText('Alamat Webhook');
    expect(screen.queryByText('Masukkan URL HTTPS yang valid.')).not.toBeInTheDocument();

    fireEvent.focus(input);
    expect(screen.getByText('Masukkan URL HTTPS yang valid.')).toBeInTheDocument();

    fireEvent.blur(input);
    expect(screen.queryByText('Masukkan URL HTTPS yang valid.')).not.toBeInTheDocument();

    fireEvent.focus(input);
    rerender(
      <Field data-invalid={true}>
        <FieldLabel htmlFor="test-field-input">Alamat Webhook</FieldLabel>
        <input id="test-field-input" type="url" aria-invalid="true" />
        <FieldDescription revealOnFocus>Masukkan URL HTTPS yang valid.</FieldDescription>
        <FieldError errors={[{ message: 'URL wajib diisi.' }]} />
      </Field>,
    );

    expect(screen.queryByText('Masukkan URL HTTPS yang valid.')).not.toBeInTheDocument();
    expect(screen.getByText('URL wajib diisi.')).toBeInTheDocument();
  });
});
