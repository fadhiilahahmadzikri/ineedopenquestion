'use client';

import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/ui/card';

export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center px-5">
      <Card className="w-full text-center">
        <CardHeader>
          <CardTitle>Terjadi kendala sementara</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Silakan coba muat ulang halaman ini.
          </p>
        </CardContent>
        <CardFooter>
          <Button type="button" onClick={reset} className="w-full">
            Coba lagi
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
