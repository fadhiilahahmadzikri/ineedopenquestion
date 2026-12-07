import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/ui/card';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center px-5">
      <Card className="w-full text-center">
        <CardHeader>
          <CardTitle>Halaman tidak ditemukan</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Tautan wawancara tidak tersedia atau sudah ditutup.
          </p>
        </CardContent>
        <CardFooter>
          <Button
            render={<Link href="/" />}
            nativeButton={false}
            variant="secondary"
            className="w-full"
          >
            Kembali ke beranda
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
