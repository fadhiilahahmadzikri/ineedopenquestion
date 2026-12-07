import Link from 'next/link';
import { MicIcon } from 'lucide-react';
import { listPublishedInterviews } from '@/entities/interview/server';
import { PAGE_ROUTES } from '@/shared/config';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/shared/ui/card';

export async function HomePage() {
  const items = await listPublishedInterviews();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-card shadow-[0_0_32px_var(--glow)]">
          <MicIcon className="size-5 text-foreground" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Pusat Wawancara</h1>
        <p className="text-sm text-muted-foreground">
          Pilih topik wawancara di bawah ini untuk memulai.
        </p>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Belum ada wawancara yang sedang dibuka saat ini.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="gap-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  {item.estimatedMinutes ? (
                    <Badge variant="outline" className="shrink-0">
                      ~{item.estimatedMinutes} menit
                    </Badge>
                  ) : null}
                </div>
                {item.description ? <CardDescription>{item.description}</CardDescription> : null}
              </CardHeader>
              <CardFooter>
                <Button
                  render={<Link href={PAGE_ROUTES.INTERVIEW_LANDING(item.slug)} />}
                  nativeButton={false}
                  className="h-11 w-full rounded-xl"
                >
                  Mulai Wawancara
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
