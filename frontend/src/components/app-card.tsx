// card styles specific to LeetMeet, to let us customize without touching card.tsx itself
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Label } from '@/components/ui/label';

function AppCard({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <Card className={cn('w-96 rounded-md px-2 gap-0', className)} {...props} />
  );
}

const appCardHeaderVariants = cva('font-semibold flex items-center', {
  variants: {
    size: {
      default: 'text-base font-bold mt-2',
      sm: 'text-sm',
      lg: 'mt-4 text-lg font-medium justify-center text-center',
    },
  },
  defaultVariants: {
    size: 'default',
  },
});

function AppCardHeader({
  size = 'default',
  className,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof appCardHeaderVariants>) {
  return (
    <CardHeader
      className={cn(appCardHeaderVariants({ size }), className)}
      {...props}
    />
  );
}

function AppCardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <CardContent className={cn('', className)} {...props} />;
}

function AppCardInput({
  className,
  label,
  asPassword,
  ...props
}: React.ComponentProps<'input'> & { label?: string; asPassword?: boolean }) {
  const CardInput = asPassword ? PasswordInput : Input;

  // unlabeled input
  if (!label) {
    return <CardInput className={cn('mt-5', className)} {...props} />;
  }

  // labeled input
  return (
    <div className={cn('mt-5', className)}>
      <Label htmlFor={label} className="mb-2">
        {label}
      </Label>
      <CardInput id={label} className="mt-0" {...props} />
    </div>
  );
}

const appCardButtonVariants = cva('font-semibold rounded-sm mt-5', {
  variants: {
    variant: {
      black:
        'bg-foreground text-background hover:bg-foreground/80 focus:border-foreground',
      blue: 'bg-brand-blue text-primary-foreground hover:bg-brand-blue/80 focus:border-brand-blue',
      secondary:
        'bg-secondary text-secondary-foreground hover:bg-secondary/80 focus:border-secondary',
      transparent:
        'bg-transparent border-border text-foreground hover:bg-secondary',
      destructive:
        'bg-destructive text-primary-foreground hover:bg-destructive/80 focus:border-destructive',
    },
    size: {
      default: 'h-10 px-4 text-base',
      sm: 'h-10 text-sm px-4',
      lg: 'h-9 w-full text-center',
    },
  },
  defaultVariants: {
    variant: 'black',
    size: 'default',
  },
});

function AppCardButton({
  size = 'default',
  variant = 'black',
  className,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof appCardButtonVariants>) {
  return (
    <Button
      className={cn(appCardButtonVariants({ size, variant }), className)}
      {...props}
    />
  );
}

export { AppCard, AppCardHeader, AppCardContent, AppCardInput, AppCardButton };
