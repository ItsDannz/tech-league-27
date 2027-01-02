import type { Metadata } from 'next';
import { LoginForm } from '@/components/shared/LoginForm';

export const metadata: Metadata = {
  title: 'Masuk — AI Expansion Agent',
};

export default function LoginPage() {
  return <LoginForm />;
}
