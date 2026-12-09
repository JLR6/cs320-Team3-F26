'use client';

import { Separator } from '@base-ui/react';
import {
  Trash,
  ArrowRight,
  UserRound,
  Mail,
  Lock,
  Link,
  type LucideIcon,
} from 'lucide-react';
import { cn } from 'cn';
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import {
  AppCardHeader,
  AppCardInput,
  AppCardButton,
} from '@/components/app-card';
import { FieldError } from './FieldError';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/use-user';
import { useState } from 'react';
import { toast } from 'sonner';

// shared logic
type UserAttributes = {
  email?: string;
  password?: string;
  data?: object;
};

function useUpdatePopupSetup(
  valueName: string,
  constructData: (value: string) => UserAttributes,
  defaultValue: string = '',
  validate?: (value: string) => Promise<string | null>,
) {
  const [errorMessage, setErrorMessage] = useState('');
  const [value, setValue] = useState(defaultValue);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.SubmitEvent) {
    event.preventDefault();
    setErrorMessage('');
    setLoading(true);

    try {
      const supabase = createClient();

      // performing any special validation
      if (validate) {
        const validationError = await validate(value);
        if (validationError) {
          setErrorMessage(validationError);
          setLoading(false);
          return;
        }
      }

      // updating
      const { error } = await supabase.auth.updateUser(constructData(value));
      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      } else {
        toast.success(`${valueName} updated`);
      }
    } catch {
      setErrorMessage('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return {
    errorMessage,
    setValue,
    loading,
    handleSubmit,
  };
}

// shared components
function UpdatePopup(
  valueName: string,
  constructData: (value: string) => UserAttributes,
  defaultValue: string = '',
  validate?: (value: string) => Promise<string | null>,
) {
  const { errorMessage, setValue, loading, handleSubmit } = useUpdatePopupSetup(
    valueName,
    constructData,
    defaultValue,
    validate,
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      <AppCardHeader>Update Your {valueName}</AppCardHeader>
      <AppCardInput
        defaultValue={defaultValue}
        placeholder={`Enter ${valueName}`}
        onChange={(event) => setValue(event.target.value)}
        disabled={loading}
      />
      <FieldError
        id={`${valueName.replace(' ', '')}-error`}
        message={errorMessage}
      />

      {CancelOrSaveButtons(loading)}
    </form>
  );
}

function CancelOrSaveButtons(disabled: boolean) {
  return (
    <div className="w-full flex">
      <DialogClose
        render={
          <AppCardButton size="sm" variant="secondary" className="ml-auto">
            Cancel
          </AppCardButton>
        }
      />
      <AppCardButton
        size="sm"
        className="ml-2"
        type="submit"
        disabled={disabled}
      >
        Save
      </AppCardButton>
    </div>
  );
}

function UpdateUsernameDialog(defaultValue?: string) {
  return UpdatePopup(
    'Username',
    (value: string) => ({ data: { username: value } }),
    defaultValue,
  );
}

function UpdateEmailDialog(defaultValue?: string) {
  async function checkUniqueEmail(value: string) {
    const supabase = createClient();
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('email')
      .eq('email', value)
      .maybeSingle();
    if (checkError) {
      return 'Could not check email availability. Please try again.';
    }
    if (existingUser) {
      return 'An account with this email already exists';
    }
    return null;
  }

  return UpdatePopup(
    'Email',
    (value: string) => ({ email: value }),
    defaultValue,
    checkUniqueEmail,
  );
}

function UpdatePasswordDialog() {
  return UpdatePopup('Password', (value: string) => ({
    data: { username: value },
  }));
}

function UpdateLeetcodeIdDialog(defaultValue?: string) {
  return UpdatePopup(
    'LeetCode ID',
    (value: string) => ({ data: { leetcode_id: value } }),
    defaultValue,
  );
}

type SettingsSectionsProps = {
  header: string;
  items: { title: string; icon: LucideIcon; dialogContent?: React.ReactNode }[];
  className?: string;
};
function SettingsSection({ header, items, className }: SettingsSectionsProps) {
  return (
    <div className="mt-8 mx-4">
      <h2 className="font-semibold">{header}</h2>
      <div
        className={cn(
          'rounded-md border border-border font-medium mt-3',
          className,
        )}
      >
        {items.map((item, index) => {
          const Icon = item.icon;

          return (
            <Dialog key={item.title}>
              {index ? (
                <Separator className="border-[0.5] border-border" />
              ) : null}
              <DialogTrigger
                key={item.title}
                className="py-5 px-6 flex flex-row items-center gap-3 w-full hover:bg-secondary"
              >
                <Icon className="h-4.5 w-4.5" />
                {item.title}
                <ArrowRight className="h-4.5 w-4.5 ml-auto text-secondary-foreground" />
              </DialogTrigger>
              <DialogContent showCloseButton={false} className="max-w-110!">
                {item.dialogContent}
              </DialogContent>
            </Dialog>
          );
        })}
      </div>
    </div>
  );
}

function Settings() {
  const authUser = useUser();

  return (
    <div className="w-full flex items-center justify-center">
      <div className="max-w-223 w-full">
        <SettingsSection
          header="General"
          items={[
            {
              title: 'Username',
              icon: UserRound,
              dialogContent: UpdateUsernameDialog(
                authUser?.user_metadata.username,
              ),
            },
            {
              title: 'Email',
              icon: Mail,
              dialogContent: UpdateEmailDialog(authUser?.email),
            },
            {
              title: 'Password',
              icon: Lock,
              dialogContent: UpdatePasswordDialog(),
            },
            {
              title: 'LeetCode ID',
              icon: Link,
              dialogContent: UpdateLeetcodeIdDialog(
                authUser?.user_metadata.leetcode_id,
              ),
            },
          ]}
        />

        <SettingsSection
          header="Danger Zone"
          items={[{ title: 'Delete Account', icon: Trash }]}
          className="text-destructive"
        />
      </div>
    </div>
  );
}

export { Settings };
