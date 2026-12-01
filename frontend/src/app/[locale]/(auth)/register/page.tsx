import { AuthScreen } from '@/components/auth/AuthScreen';

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthScreen mode="register" next={next} />;
}
