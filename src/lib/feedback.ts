import Constants from 'expo-constants';
import { supabase } from './supabase/client';

export type FeedbackInput = {
  kind: 'fix' | 'note';
  message: string;
  ruleKey?: string;
  requirementTitle?: string;
  place?: string;
};

/** Saves a correction or a note for the team. Returns an error message, or null when sent. */
export async function sendFeedback(input: FeedbackInput): Promise<string | null> {
  if (!input.message.trim()) return 'Write a short note first.';
  if (!supabase) return null; // preview mode: nothing to send to
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from('suggestions').insert({
    user_id: auth.user?.id,
    kind: input.kind,
    message: input.message.trim(),
    rule_key: input.ruleKey ?? null,
    requirement_title: input.requirementTitle ?? null,
    place: input.place ?? null,
    app_version: Constants.expoConfig?.version ?? null,
  });
  return error ? "Couldn't send. Check your connection and try again." : null;
}
