import Link from 'next/link';
import { CheckCircle2Icon } from 'lucide-react';
import { getPublishedInterviewBySlug } from '@/entities/interview/server';
import { PAGE_ROUTES } from '@/shared/config';
import { getDictionary, getHtmlLang } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/ui/card';

export async function InterviewCompletePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const published = await getPublishedInterviewBySlug(slug);
  const locale = published?.definition.locale ?? 'id-ID';
  const t = getDictionary(locale);
  const endNode = published?.definition.questions.find((q) => q.type === 'end');

  return (
    <div
      lang={getHtmlLang(locale)}
      className="flex flex-1 flex-col items-center justify-center py-6"
    >
      <Card className="w-full text-center">
        <CardHeader className="items-center gap-3">
          <CheckCircle2Icon className="size-10 text-foreground" />
          <CardTitle className="text-xl font-semibold">
            {endNode?.type === 'end' ? endNode.title : t.doneDefaultTitle}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {endNode?.type === 'end' ? endNode.message : t.doneDefaultMessage}
          </p>
        </CardContent>
        <CardFooter>
          <Button
            render={<Link href={PAGE_ROUTES.INTERVIEW_LANDING(slug)} />}
            nativeButton={false}
            variant="secondary"
            className="h-11 w-full rounded-xl"
          >
            {t.appName}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
