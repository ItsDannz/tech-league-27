'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Compass, KeyRound, Lock, Shield, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SyntheticBadge } from '@/components/shared/SyntheticBadge';
import { authApi, normalizeApiError } from '@/frontend/api-client';
import type { Peran } from '@/frontend/types';
import { cn } from '@/frontend/utils';

const DEMO_ACCOUNTS: Array<{
  peran: Peran;
  title: string;
  email: string;
  akses: string;
}> = [
  {
    peran: 'owner',
    title: 'Pemilik Brand (Owner)',
    email: 'demo-owner@example.test',
    akses: 'Akses penuh: baca, simulasi, setujui/tolak 3 gerbang, skenario ongkir & reset demo.',
  },
  {
    peran: 'admin',
    title: 'Admin Ekspansi',
    email: 'demo-admin@example.test',
    akses: 'Baca, simulator harga, skenario kenaikan ongkir & reset demo (tanpa approve gerbang).',
  },
  {
    peran: 'viewer',
    title: 'Viewer (Pengamat)',
    email: 'demo-viewer@example.test',
    akses: 'Baca seluruh dashboard, audit log, outbox, sell-through & unduh PDF kit.',
  },
];

export function LoginForm() {
  const router = useRouter();
  const passwordInputRef = React.useRef<HTMLInputElement>(null);
  const errorBoxRef = React.useRef<HTMLDivElement>(null);

  const [email, setEmail] = React.useState('demo-owner@example.test');
  const [password, setPassword] = React.useState('');
  const [selectedRole, setSelectedRole] = React.useState<Peran | null>('owner');
  const [submitting, setSubmitting] = React.useState(false);
  const [errorState, setErrorState] = React.useState<{
    code: string;
    message: string;
    hint: string;
  } | null>(null);

  const handleSelectDemo = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(account.email);
    setSelectedRole(account.peran);
    setErrorState(null);
    requestAnimationFrame(() => {
      passwordInputRef.current?.focus();
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorState(null);

    if (!email.trim() || !password) {
      setErrorState({
        code: 'VALIDATION_ERROR',
        message: 'Email dan kata sandi wajib diisi.',
        hint: 'Pilih salah satu akun demo lalu masukkan kata sandi sesuai variabel lingkungan DEMO_PASSWORD.',
      });
      requestAnimationFrame(() => errorBoxRef.current?.focus());
      return;
    }

    setSubmitting(true);
    try {
      await authApi.login(email.trim(), password);
      router.replace('/dashboard');
      router.refresh();
    } catch (err) {
      setErrorState(normalizeApiError(err));
      requestAnimationFrame(() => errorBoxRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
      <div className="grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Panel Konteks Produk & Pilihan Cepat 3 Akun Demo */}
        <section className="flex flex-col justify-between gap-6 rounded-xl border border-border bg-card p-6 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-foreground">
                    AI Expansion Agent
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    Tech League 27 · Platform Ekspansi Brand Lokal
                  </p>
                </div>
              </div>
              <SyntheticBadge label="Lingkungan Demo Sintetis" />
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              Rencanakan ekspansi 3 SKU ke Surabaya, Medan, dan Makassar dengan audit
              kesiapan izin, mesin harga <em className="not-italic font-medium text-foreground">landed</em> deterministik,
              peringkat 12 mitra reseller, serta 3 gerbang persetujuan manusia berantai.
            </p>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pilihan Cepat 3 Akun Demo (RBAC)
                </h2>
                <span className="text-[11px] text-muted-foreground">
                  Klik peran untuk mengisi email
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {DEMO_ACCOUNTS.map((acc) => {
                  const active = selectedRole === acc.peran && email === acc.email;
                  return (
                    <button
                      key={acc.peran}
                      type="button"
                      onClick={() => handleSelectDemo(acc)}
                      aria-pressed={active}
                      className={cn(
                        'flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-primary bg-secondary/70'
                          : 'border-border bg-background/40 hover:border-primary/50 hover:bg-secondary/30',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <UserCheck
                            className="h-4 w-4 text-primary"
                            aria-hidden="true"
                          />
                          {acc.title}
                        </span>
                        <StatusBadge status={acc.peran} />
                      </div>
                      <p className="font-data text-xs text-primary">{acc.email}</p>
                      <p className="text-xs text-muted-foreground">{acc.akses}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Seluruh kredensial diautentikasi melalui{' '}
              <code className="font-data text-foreground">POST /api/auth/login</code>{' '}
              dengan cookie sesi <code className="font-data text-foreground">httpOnly</code>.
              Kata sandi demo tidak disimpan di kode repositori dan mengikuti nilai{' '}
              <code className="font-data text-foreground">DEMO_PASSWORD</code> saat seed.
            </p>
          </div>
        </section>

        {/* Form Login */}
        <Card className="flex flex-col justify-center lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Masuk ke Workspace</span>
            </CardTitle>
            <CardDescription>
              Gunakan email akun demo di samping dan masukkan kata sandi demo Anda.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {errorState ? (
              <div ref={errorBoxRef} tabIndex={-1} className="mb-4 outline-none">
                <Alert variant="destructive">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <AlertTitle>Gagal Masuk</AlertTitle>
                      <Badge variant="danger" className="font-data text-[11px]">
                        {errorState.code}
                      </Badge>
                    </div>
                    <AlertDescription>
                      <p className="font-medium text-red-950">{errorState.message}</p>
                      <p className="mt-0.5 text-red-900/90">{errorState.hint}</p>
                    </AlertDescription>
                  </div>
                </Alert>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email Akun</Label>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="demo-owner@example.test"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    const matched = DEMO_ACCOUNTS.find((a) => a.email === e.target.value);
                    setSelectedRole(matched?.peran ?? null);
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Kata Sandi</Label>
                <Input
                  ref={passwordInputRef}
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi demo (DEMO_PASSWORD)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Sesuai konfigurasi <code className="font-data">DEMO_PASSWORD</code> pada
                  lingkungan server/seed.
                </p>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Memverifikasi Sesi…' : 'Masuk Dashboard'}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
