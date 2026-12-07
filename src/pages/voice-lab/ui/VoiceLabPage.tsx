import { notFound } from 'next/navigation';
import { getClientEnv } from '@/shared/config';
import { VoiceLabClient } from './VoiceLabClient';

export function VoiceLabPage() {
  if (getClientEnv().NEXT_PUBLIC_ENABLE_VOICE_LAB !== '1') {
    notFound();
  }
  return <VoiceLabClient />;
}
