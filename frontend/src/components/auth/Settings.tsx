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
import { Dialog, DialogContent, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { AppCardHeader, AppCardInput, AppCardButton } from '@/components/app-card';
// import { FieldError } from './FieldError';
import { createClient } from '@/lib/supabase/client';

async function UpdateUsernameDialog() {

  const supabase = createClient();
  const { data: {user} } = await supabase.auth.getUser();
  const username = user?.user_metadata.username

  return (
    <DialogContent showCloseButton={false} className="max-w-110!">
      <AppCardHeader>Update Your Username</AppCardHeader>
      <AppCardInput defaultValue={username} className="mt-0"/>

      <div className="w-full flex">
        <DialogClose render={<AppCardButton size="sm" variant="secondary" className="ml-auto mt-0">Cancel</AppCardButton>} />
        <AppCardButton size="sm" className="ml-2 mt-0">Save</AppCardButton>
      </div>
    </DialogContent>
  );
}

async function UpdateEmailDialog() {

  const supabase = createClient();
  const { data: {user} } = await supabase.auth.getUser();
  const email = user?.email

  return (
    <DialogContent showCloseButton={false} className="max-w-110!">
      <AppCardHeader>Update Your Email</AppCardHeader>
      <AppCardInput defaultValue={email} className="mt-0"/>

      <div className="w-full flex">
        <DialogClose render={<AppCardButton size="sm" variant="secondary" className="ml-auto mt-0">Cancel</AppCardButton>} />
        <AppCardButton size="sm" className="ml-2 mt-0">Save</AppCardButton>
      </div>
    </DialogContent>
  );
}


async function UpdatePasswordDialog() {

  return (
    <DialogContent showCloseButton={false} className="max-w-110!">
      <AppCardHeader>Password</AppCardHeader>
      <AppCardInput label="Current Password" className="mt-0 text-muted-foreground" asPassword/>
      <AppCardInput label="New Password" className="mt-0 text-muted-foreground" asPassword/>

      <div className="w-full flex">
        <DialogClose render={<AppCardButton size="sm" variant="secondary" className="ml-auto mt-0">Cancel</AppCardButton>} />
        <AppCardButton size="sm" className="ml-2 mt-0">Save</AppCardButton>
      </div>
    </DialogContent>
  );
}


function UpdateLeetCodeIDDialog() {

  return (
    <DialogContent showCloseButton={false} className="max-w-110!">
      <AppCardHeader>Update Your LeetCode ID</AppCardHeader>
      <AppCardInput placeholder="LeetCode ID" className="mt-0"/>

      <div className="w-full flex">
        <DialogClose render={<AppCardButton size="sm" variant="secondary" className="ml-auto mt-0">Cancel</AppCardButton>} />
        <AppCardButton size="sm" className="ml-2 mt-0">Save</AppCardButton>
      </div>
    </DialogContent>
  );
}

type SettingsSectionsProps = {
  header: string;
  items: { title: string; icon: LucideIcon, dialogContent?: typeof DialogContent }[];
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
          const ItemDialogContent = item.dialogContent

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
              {ItemDialogContent ? <ItemDialogContent/> : <DialogContent>{item.title}</DialogContent>}
            </Dialog>
          );
        })}
      </div>
    </div>
  );
}

function Settings() {
  return (
    <div className="w-full flex items-center justify-center">
      <div className="max-w-223 w-full">
        <SettingsSection
          header="General"
          items={[
            { title: 'Username', icon: UserRound, dialogContent: UpdateUsernameDialog },
            { title: 'Email', icon: Mail, dialogContent: UpdateEmailDialog },
            { title: 'Password', icon: Lock, dialogContent: UpdatePasswordDialog },
            { title: 'LeetCode ID', icon: Link, dialogContent: UpdateLeetCodeIDDialog },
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
