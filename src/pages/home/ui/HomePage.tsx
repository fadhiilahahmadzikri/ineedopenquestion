import Link from 'next/link';
import { MicIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/shared/ui/card';

export function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-8">
      <Card>
        <CardHeader className="items-center gap-3 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-secondary">
            <MicIcon className="size-5 text-foreground" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl font-semibold tracking-tight">
            Platform Wawancara Suara
          </CardTitle>
          <CardDescription>
            Setiap proyek wawancara memiliki tautan khususnya sendiri yang dibagikan langsung
            kepada narasumber.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-xs text-muted-foreground">
          Jika Anda diminta mengisi wawancara, silakan buka tautan khusus yang diberikan oleh
          penyelenggara.
        </CardContent>
        <CardFooter>
          <Button
            render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}
            nativeButton={false}
            variant="outline"
            className="h-11 w-full rounded-xl"
          >
            Masuk ke Panel Pengelola
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
