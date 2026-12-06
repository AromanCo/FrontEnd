import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ notes: vi.fn(), families: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), replace: vi.fn() }));
const auth = vi.hoisted(() => ({ authEnabled: true, loading: false, user: { id: 'user-a', mobile_e164: '+989120000001', role: 'customer' } as { id: string; mobile_e164: string; role: string } | null }));
vi.mock('@/components/auth/AuthProvider', () => ({ useAuth: () => ({ ...auth, refresh: vi.fn(), logout: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({
  ApiError: class ApiError extends Error { constructor(public status: number, message: string) { super(message); } },
  catalog: { notes: mocks.notes, families: mocks.families },
  concepts: { get: mocks.get, create: mocks.create, update: mocks.update },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace, push: vi.fn(), bfcacheId: 'b' }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props}>{children}</a> }));
import { CreativeStudio } from '@/components/studio/CreativeStudio';
import { StudioDraftProvider } from '@/lib/studio/draft-transfer';

const note = { id: '00000000-0000-4000-8000-000000000001', slug: 'lavender', name: 'اسطوخودوس', description: null, is_demo: true, family_id: '00000000-0000-4000-8000-000000000101' };
const ID = '11111111-1111-4111-8111-111111111111';
const saved = (name: string) => ({ id: ID, name, notes: [{ note_id: note.id, layer: 'heart', position: 0 }] });
const studio = (conceptId?: string) => <StudioDraftProvider><CreativeStudio conceptId={conceptId} /></StudioDraftProvider>;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  auth.user = { id: 'user-a', mobile_e164: '+989120000001', role: 'customer' };
  mocks.families.mockResolvedValue([]);
  mocks.notes.mockResolvedValue([note]);
  mocks.create.mockImplementation(async (body: { name: string }) => saved(body.name));
  mocks.update.mockImplementation(async (_id: string, body: { name: string }) => saved(body.name));
  mocks.get.mockResolvedValue(saved('رایحه من'));
});

it('opens the saved concept address after the first save and keeps editing that concept', async () => {
  const { rerender } = render(studio());
  fireEvent.click(await screen.findByRole('button', { name: /اسطوخودوس/ }));
  fireEvent.click(screen.getAllByRole('button', { name: 'ذخیره مفهوم' })[0]);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith(`/studio/creative?concept=${ID}`, { scroll: false }));
  expect(mocks.create).toHaveBeenCalledTimes(1);

  rerender(studio(ID));
  expect(await screen.findByText('مفهوم رایحه با موفقیت ذخیره شد.')).toBeInTheDocument();
  expect(mocks.get).not.toHaveBeenCalled();
  expect(screen.getByRole('status', { name: '1 از ۶ نت انتخاب شده' })).toBeInTheDocument();
  fireEvent.change(screen.getByDisplayValue('رایحه من'), { target: { value: 'نام تازه' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'ذخیره تغییرات' })[0]);
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(ID, expect.objectContaining({ name: 'نام تازه' })));
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(mocks.replace).toHaveBeenCalledTimes(1);
});

it('starts a clean draft when the address leaves the saved concept', async () => {
  const { rerender } = render(studio());
  fireEvent.click(await screen.findByRole('button', { name: /اسطوخودوس/ }));
  fireEvent.click(screen.getAllByRole('button', { name: 'ذخیره مفهوم' })[0]);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
  rerender(studio(ID));
  await screen.findByText('مفهوم رایحه با موفقیت ذخیره شد.');
  rerender(studio());
  expect((await screen.findAllByRole('button', { name: 'ذخیره مفهوم' })).length).toBeGreaterThan(0);
  expect(screen.getByRole('status', { name: '0 از ۶ نت انتخاب شده' })).toBeInTheDocument();
});

it('loads the concept from the server when the address is opened fresh', async () => {
  render(studio(ID));
  await waitFor(() => expect(mocks.get).toHaveBeenCalledWith(ID, expect.anything()));
  expect((await screen.findAllByRole('button', { name: 'ذخیره تغییرات' })).length).toBeGreaterThan(0);
});
