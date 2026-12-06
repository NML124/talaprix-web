import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  isDevMode,
  signal,
  viewChildren,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideArrowRight, LucideMail } from '@lucide/angular';
import {
  SupabaseClientService,
  SupabaseConfig,
} from '@talaprix/shared/data-access';
import { AuthSessionStore } from '@talaprix/users/data-access';
import type { UserRole } from '@talaprix/users/domain';
import { AuthBrandPanel } from './auth-brand-panel';

@Component({
  selector: 'lib-users-feature-auth',
  imports: [
    FormsModule,
    RouterLink,
    LucideArrowLeft,
    LucideArrowRight,
    LucideMail,
    AuthBrandPanel,
  ],
  templateUrl: './users-feature-auth.html',
  styleUrl: './auth-private.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersFeatureAuth {
  readonly #supabase = inject(SupabaseClientService);
  readonly #supabaseConfig = inject(SupabaseConfig);
  readonly #route = inject(ActivatedRoute);
  readonly #router = inject(Router);
  readonly #session = inject(AuthSessionStore);
  readonly #privatePortal = this.#route.snapshot.data['privatePortal'] === true;
  protected readonly privatePortal = this.#privatePortal;
  protected readonly googleSignInVisible = !this.#privatePortal;
  protected readonly demoCredentialsVisible =
    isDevMode() && this.#privatePortal && !this.#supabaseConfig.isConfigured;
  protected readonly otpInputs =
    viewChildren<ElementRef<HTMLInputElement>>('otpInput');
  protected email = '';
  protected readonly otpDigits = signal<string[]>(Array(6).fill(''));
  protected readonly otpRequested = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly error = signal('');
  protected readonly info = signal('');

  protected resetEmail(): void {
    this.otpRequested.set(false);
    this.otpDigits.set(Array(6).fill(''));
    this.error.set('');
    this.info.set('');
  }

  constructor() {
    effect(() => {
      if (!this.#privatePortal) return;
      const roles = this.#session.user()?.roles ?? [];
      const isAdmin = roles.some((role) =>
        ['admin', 'catalog-manager', 'scraper-operator'].includes(role),
      );
      const isShop = roles.includes('shop');
      if (!isAdmin && !isShop) return;
      const requested = this.#route.snapshot.queryParamMap.get('returnUrl');
      const safeRequested =
        requested &&
        !requested.startsWith('//') &&
        (isAdmin
          ? /^\/admin(?:\/|\?|$)/.test(requested)
          : /^\/shop(?:\/|\?|$)/.test(requested));
      void this.#router.navigateByUrl(
        safeRequested ? requested : isAdmin ? '/admin' : '/shop',
      );
    });
  }

  protected async submit(): Promise<void> {
    this.error.set('');
    this.info.set('');

    const email = this.email.trim().toLowerCase();
    if (!email) {
      this.error.set('Renseignez votre adresse email.');
      return;
    }

    if (!this.isEmailValid(email)) {
      this.error.set('Saisissez une adresse email valide.');
      return;
    }

    if (this.demoCredentialsVisible) {
      if (!this.demoRoleForEmail(email)) {
        this.error.set(
          'Utilisez un identifiant de démonstration affiché ci-dessous.',
        );
        return;
      }
      this.email = email;
      this.otpDigits.set(Array(6).fill(''));
      this.otpRequested.set(true);
      this.info.set(`Mode démo local : code de test prêt pour ${email}.`);
      queueMicrotask(() => this.focusOtpInput(0));
      return;
    }

    const client = this.#supabase.client;
    if (!client) {
      this.error.set(
        'La connexion n’est pas configurée. Renseignez SUPABASE_URL et SUPABASE_ANON_KEY dans le fichier .env, puis relancez npm start.',
      );
      return;
    }

    this.isSubmitting.set(true);
    const { error } = await client.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: !this.#privatePortal,
        emailRedirectTo: this.authRedirectUrl(),
      },
    });
    this.isSubmitting.set(false);
    if (error) this.error.set(this.toSendError(error.message));
    else {
      this.email = email;
      this.otpDigits.set(Array(6).fill(''));
      this.otpRequested.set(true);
      this.info.set(`Un code à 6 chiffres vient d’être envoyé à ${email}.`);
      queueMicrotask(() => this.focusOtpInput(0));
    }
  }

  protected async verifyOtp(): Promise<void> {
    this.error.set('');
    this.info.set('');
    const otp = this.otpDigits().join('');
    if (!/^\d{6}$/.test(otp)) {
      this.error.set('Saisissez le code à 6 chiffres reçu par email.');
      return;
    }
    const email = this.email.trim().toLowerCase();
    if (this.demoCredentialsVisible) {
      const role = this.demoRoleForEmail(email);
      if (!role || otp !== '123456') {
        this.otpDigits.set(Array(6).fill(''));
        this.error.set('Identifiant ou code de démonstration invalide.');
        queueMicrotask(() => this.focusOtpInput(0));
        return;
      }
      if (!this.#session.authenticateDemo(email)) {
        this.error.set(
          'La session de démonstration ne peut pas être conservée.',
        );
        return;
      }
      this.info.set('Accès de démonstration local activé.');
      return;
    }
    const client = this.#supabase.client;
    if (!client) return;
    this.isSubmitting.set(true);
    const { error } = await client.auth.verifyOtp({
      email: this.email.trim(),
      token: otp,
      type: 'email',
    });
    this.isSubmitting.set(false);
    if (error) {
      this.otpDigits.set(Array(6).fill(''));
      this.error.set(this.toVerificationError(error.message));
      queueMicrotask(() => this.focusOtpInput(0));
    } else this.info.set('Connexion réussie.');
  }

  protected updateOtpDigit(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    const digits = [...this.otpDigits()];
    digits[index] = digit;
    this.otpDigits.set(digits);
    input.value = digit;
    if (digit && index < digits.length - 1) this.focusOtpInput(index + 1);
  }

  protected handleOtpKeydown(index: number, event: KeyboardEvent): void {
    if (event.key !== 'Backspace' || this.otpDigits()[index]) return;
    if (index > 0) {
      const digits = [...this.otpDigits()];
      digits[index - 1] = '';
      this.otpDigits.set(digits);
      this.focusOtpInput(index - 1);
    }
  }

  protected pasteOtp(event: ClipboardEvent): void {
    event.preventDefault();
    const digits = event.clipboardData
      ?.getData('text')
      .replace(/\D/g, '')
      .slice(0, 6);
    if (!digits) return;
    this.otpDigits.set(
      Array.from({ length: 6 }, (_, index) => digits[index] ?? ''),
    );
    this.focusOtpInput(Math.min(digits.length, 6) - 1);
  }

  protected async startGoogleSignIn(): Promise<void> {
    this.error.set('');
    const client = this.#supabase.client;
    if (!client) {
      this.error.set('La connexion n’est pas encore configurée.');
      return;
    }
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: this.authRedirectUrl() },
    });
    if (error) this.error.set(error.message);
  }

  private isEmailValid(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  private demoRoleForEmail(email: string): UserRole | null {
    if (!this.demoCredentialsVisible) return null;
    if (email === 'admin.demo@talaprix.cd') return 'admin';
    if (email === 'shop.demo@talaprix.cd') return 'shop';
    return null;
  }

  private authRedirectUrl(): string {
    const url = new URL('/auth', window.location.origin);
    if (this.#privatePortal) {
      const returnUrl = this.#route.snapshot.queryParamMap.get('returnUrl');
      if (returnUrl) url.searchParams.set('returnUrl', returnUrl);
    }
    return url.toString();
  }

  private focusOtpInput(index: number): void {
    this.otpInputs()[index]?.nativeElement.focus();
  }

  private toVerificationError(message: string): string {
    const normalized = message.toLowerCase();
    if (normalized.includes('expired') || normalized.includes('invalid'))
      return 'Ce code est invalide ou a expiré. Demandez un nouveau code puis réessayez.';
    return 'La vérification a échoué. Vérifiez le code reçu puis réessayez.';
  }

  private toSendError(message: string): string {
    const normalized = message.toLowerCase();
    if (normalized.includes('rate limit') || normalized.includes('too many'))
      return 'Vous avez demandé trop de codes. Attendez quelques instants avant de réessayer.';
    return 'Impossible d’envoyer le code pour le moment. Réessayez dans quelques instants.';
  }
}
