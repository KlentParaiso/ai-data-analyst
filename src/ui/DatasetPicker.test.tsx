import { test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DatasetPicker } from './DatasetPicker';

const samples = [{ id: 's', file: 's.csv', title: 'Sample', questions: ['q?'] }];
const base = { samples, preview: null, loading: false, error: null, onFile: vi.fn(), onSample: vi.fn() };

test('data cannot be changed while a question is running', () => {
  render(<DatasetPicker {...base} label="a.csv · 3 rows · 2 columns" busy />);
  expect(screen.getByRole('button', { name: 'Change data' })).toHaveProperty('disabled', true);
});

test('samples, file picker and drop are off while busy', () => {
  const onFile = vi.fn();
  render(<DatasetPicker {...base} onFile={onFile} label={null} busy />);
  expect(screen.getByRole('button', { name: /Sample/ })).toHaveProperty('disabled', true);
  expect(screen.getByLabelText(/Upload a CSV/)).toHaveProperty('disabled', true);
  const file = new File(['a\n1\n'], 'a.csv');
  fireEvent.drop(screen.getByText('Upload a CSV').closest('label')!, { dataTransfer: { files: [file] } });
  expect(onFile).not.toHaveBeenCalled();
});
