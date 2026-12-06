import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { SupabaseFunctions } from '@talaprix/shared/data-access';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminUserSearch, privateUserResults } from './admin-user-search';
import { AdminLiveUser } from '../live/admin-live-user';

const user = {
  uid: '10000000-0000-4000-8000-000000000002',
  name: 'Elodie Kabila',
  email_masked: 'elo•••@gmail.com',
  phone_masked: '+243 ••• 456',
  created_at: '2026-12-05T10:00:00Z',
  role: { role_id: 'user', title: 'user' },
  has_shop: true,
};
const count = {
  privacy_version: 1,
  total: 133,
  matched: 0,
  has_more: false,
  users: [],
};
const result = { ...count, matched: 1, users: [user] };
const api = { get: vi.fn(), post: vi.fn(), put: vi.fn() };
beforeEach(() => {
  vi.resetAllMocks();
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value() {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    },
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: SupabaseFunctions, useValue: api },
      { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
    ],
  });
  api.get.mockResolvedValue(count);
  api.post.mockImplementation((_name, body) =>
    Promise.resolve(
      body.user_id
        ? { privacy_version: 1, user }
        : body.search
          ? result
          : count,
    ),
  );
  api.put.mockResolvedValue({ success: true });
});
describe('private user lookup', () => {
  it('loads only the total and never renders a directory or required filters', async () => {
    const fixture = TestBed.createComponent(AdminUserSearch);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('admin-users', {
      action: 'search',
      search: '',
    });
    expect(fixture.nativeElement.textContent).toContain('133');
    expect(fixture.nativeElement.querySelector('article')).toBeNull();
    expect(fixture.nativeElement.querySelector('select')).toBeNull();
  });
  it('requires three characters and uses POST without adding search data to the URL', async () => {
    const fixture = TestBed.createComponent(AdminUserSearch);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.input('12');
    await fixture.componentInstance.search();
    expect(api.post).toHaveBeenCalledTimes(1);
    fixture.componentInstance.input('456');
    await fixture.componentInstance.search();
    fixture.detectChanges();
    expect(api.post).toHaveBeenCalledWith(
      'admin-users',
      { action: 'search', search: '456' },
      expect.any(AbortSignal),
    );
    expect(fixture.nativeElement.textContent).toContain('+243 ••• 456');
    expect(fixture.nativeElement.textContent).toContain('elo•••@gmail.com');
    fixture.componentInstance.input('other');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('article')).toBeNull();
  });
  it('discards late results when the input changes', async () => {
    let resolve!: (value: unknown) => void;
    api.post.mockImplementation((_name, body) =>
      body.search ? new Promise((r) => (resolve = r)) : Promise.resolve(count),
    );
    const fixture = TestBed.createComponent(AdminUserSearch);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.input('456');
    const search = fixture.componentInstance.search();
    fixture.componentInstance.input('Marc');
    resolve(result);
    await search;
    expect(fixture.componentInstance.users()).toEqual([]);
    expect(fixture.componentInstance.searched()).toBe(false);
  });
  it('refuses legacy unmasked responses instead of exposing them', () => {
    expect(() =>
      privateUserResults({
        total: 1,
        users: [{ email: 'secret@example.test', phone_number: '243976123456' }],
      }),
    ).toThrow('recherche protégée');
  });
});
describe('write-only user editing', () => {
  async function editor() {
    const fixture = TestBed.createComponent(AdminLiveUser);
    fixture.componentRef.setInput('row', {
      id: user.uid,
      title: 'Elodie',
      subtitle: '',
      detail: '',
      state: 'Actif',
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }
  it('never prefills old personal or shop values and only sends the replacement', async () => {
    const fixture = await editor();
    const root: HTMLElement = fixture.nativeElement;
    for (const name of ['name', 'phone', 'shopName', 'shopLat', 'shopLon'])
      expect(
        root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value,
      ).toBe('');
    fixture.componentInstance.phone.set('+243976000123');
    await fixture.componentInstance.save();
    expect(api.put).toHaveBeenCalledWith('admin-users', {
      user_id: user.uid,
      phone_number: '+243976000123',
    });
  });
  it('does not overwrite fields when nothing was entered', async () => {
    const fixture = await editor();
    await fixture.componentInstance.save();
    expect(api.put).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('nouvelle valeur');
  });
  it('blocks replacements if the server sends the old raw detail contract', async () => {
    api.post.mockResolvedValue({
      user: { name: 'Private', phone_number: '243976123456' },
    });
    const fixture = TestBed.createComponent(AdminLiveUser);
    fixture.componentRef.setInput('row', {
      id: user.uid,
      title: 'Selected account',
      subtitle: '',
      detail: '',
      state: 'Actif',
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('243976123456');
    fixture.componentInstance.name.set('Replacement');
    await fixture.componentInstance.save();
    expect(api.put).not.toHaveBeenCalled();
  });
});
