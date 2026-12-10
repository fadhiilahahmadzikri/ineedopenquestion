import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrganizationList, SignOutButton } from '@clerk/nextjs';
import { auth } from '@clerk/nextjs/server';
import { ArrowLeftIcon, LogOutIcon, ShieldAlertIcon } from 'lucide-react';
import { getWorkspaceById } from '@/entities/workspace/server';
import { listSharedWithMeInterviewsUseCase } from '@/features/share-interview/server';
import { getOptionalVerifiedClerkViewer } from '@/shared/auth/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

export async function AdminWorkspacePage() {
  const { userId, orgId } = await auth();
  if (!userId) {
    redirect(PAGE_ROUTES.SIGN_IN);
  }

  const [activeWorkspace, viewer] = await Promise.all([
    orgId ? getWorkspaceById(orgId) : Promise.resolve(null),
    getOptionalVerifiedClerkViewer(),
  ]);
  const isSuspended = activeWorkspace?.status === 'suspended';
  const sharedInterviews =
    viewer && (!orgId || isSuspended)
      ? await listSharedWithMeInterviewsUseCase(viewer.verifiedEmails)
      : [];
  const hasSharedInvitations = sharedInterviews.length > 0;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card ring-1 ring-border">
            <Image
              src="/images/ghost-mascot.png"
              alt={APP_PUBLIC_INFO.APP_NAME}
              width={1280}
              height={1229}
              className="size-6 object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-semibold tracking-tight">Pilih Workspace Organisasi</h1>
            <p className="text-xs text-muted-foreground">
              Setiap workspace mengisolasi wawancara, jawaban narasumber, dan webhook Anda.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          {orgId && !isSuspended ? (
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-11 max-md:w-full"
              render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}
              nativeButton={false}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              Dashboard
            </Button>
          ) : hasSharedInvitations ? (
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-11 max-md:w-full"
              render={<Link href={PAGE_ROUTES.SHARED} />}
              nativeButton={false}
            >
              Undangan Masuk
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="max-md:h-11 max-md:w-full"
              render={<Link href={PAGE_ROUTES.HOME} />}
              nativeButton={false}
            >
              Jelajahi Wawancara Publik
            </Button>
          )}
          <SignOutButton redirectUrl={PAGE_ROUTES.HOME}>
            <Button variant="ghost" size="sm" className="max-md:h-11 max-md:w-full">
              <LogOutIcon data-icon="inline-start" />
              Keluar
            </Button>
          </SignOutButton>
        </div>
      </div>

      {isSuspended ? (
        <Alert variant="destructive" className="w-full">
          <ShieldAlertIcon className="size-4" aria-hidden="true" />
          <AlertTitle>Workspace &ldquo;{activeWorkspace.name}&rdquo; Diblokir Sementara</AlertTitle>
          <AlertDescription>
            {activeWorkspace.suspendedReason ||
              'Workspace ini diblokir oleh Master Admin platform. Pilih workspace lain yang aktif atau hubungi admin platform.'}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex w-full justify-center overflow-x-auto">
        <OrganizationList
          hidePersonal
          afterSelectOrganizationUrl={PAGE_ROUTES.ADMIN_HOME}
          afterCreateOrganizationUrl={PAGE_ROUTES.ADMIN_HOME}
        />
      </div>
    </div>
  );
}
