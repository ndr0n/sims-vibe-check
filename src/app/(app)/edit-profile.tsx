import { useRouter } from 'expo-router';
import { useState } from 'react';

import { errorCode, errorMessage } from '@/backend/errors';
import type { ProfileInput } from '@/backend/types';
import { Banner, Button, Screen } from '@/components/ui';
import { ProfileForm, isProfileInputValid } from '@/features/profile/ProfileForm';
import { useAuth, useMyProfile } from '@/state/AuthProvider';

export default function EditProfileScreen() {
  const router = useRouter();
  const { backend, setProfile } = useAuth();
  const profile = useMyProfile();
  const [value, setValue] = useState<ProfileInput>({
    username: profile.username,
    displayName: profile.displayName,
    avatarEmoji: profile.avatarEmoji,
    avatarColor: profile.avatarColor,
  });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<{ code: string; text: string } | null>(null);

  const save = async () => {
    setSaving(true);
    setProblem(null);
    try {
      setProfile(await backend.updateProfile({ ...value, displayName: value.displayName.trim() }));
      router.back();
    } catch (error) {
      setProblem({ code: errorCode(error), text: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const usernameCodes = ['username_taken', 'invalid_username'];
  const fieldSpecific = problem !== null && [...usernameCodes, 'invalid_display_name'].includes(problem.code);

  return (
    <Screen edges={['left', 'right']} testID="screen-edit-profile">
      <ProfileForm
        value={value}
        onChange={(next) => {
          setValue(next);
          setProblem(null);
        }}
        usernameError={problem && usernameCodes.includes(problem.code) ? problem.text : null}
        displayNameError={problem?.code === 'invalid_display_name' ? problem.text : null}
      />
      {problem && !fieldSpecific ? <Banner tone="danger" text={problem.text} /> : null}
      <Button
        title="Save"
        onPress={() => void save()}
        loading={saving}
        disabled={!isProfileInputValid(value)}
        testID="button-save-profile"
      />
    </Screen>
  );
}
