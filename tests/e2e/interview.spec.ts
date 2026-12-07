import { expect, test } from '@playwright/test';

const SAMPLE_INTERVIEW_URL = '/i/patient-journey';

async function answerQuestionVoice(
  page: import('@playwright/test').Page,
  transcript: string,
  action: 'keep' | 'change' = 'keep',
) {
  await page.evaluate((text) => {
    (window as unknown as { __E2E_TRANSCRIPT__?: string }).__E2E_TRANSCRIPT__ = text;
  }, transcript);

  await page.getByRole('button', { name: 'Ketuk untuk menjawab' }).click();

  const allowBtn = page.getByRole('button', { name: 'Izinkan mikrofon' });
  if (await allowBtn.isVisible().catch(() => false)) {
    await allowBtn.click();
  }

  await expect(page.getByRole('button', { name: 'Sudahi Jawaban' })).toBeVisible();
  await page.waitForTimeout(650);
  await page.getByRole('button', { name: 'Sudahi Jawaban' }).click();

  await expect(page.getByText('Apakah jawaban kamu sudah benar?')).toBeVisible();
  if (action === 'change') {
    await page.getByRole('button', { name: 'Ganti jawaban' }).click();
  } else {
    await page.getByRole('button', { name: 'Ya, sudah benar' }).click();
  }
}

test.describe('Voice Interview E2E (mobile Pixel 7 + FakeSpeechEngine)', () => {
  test('liveness health check connects to live Supabase database', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test('consent, change-answer redo, branching, ambiguous picker, offline sync, and reload resume', async ({
    page,
    context,
  }) => {
    test.setTimeout(60_000);
    await page.goto(SAMPLE_INTERVIEW_URL, { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Mulai' }).click();

    await expect(page.getByText('Sebelum kita mulai')).toBeVisible();
    const confirmStartBtn = page.getByRole('button', { name: 'Setuju & Mulai' });
    await expect(confirmStartBtn).toBeDisabled();

    const consentCheckbox = page.getByRole('checkbox');
    await consentCheckbox.click();
    await expect(consentCheckbox).toHaveAttribute('aria-checked', 'true');
    await expect(confirmStartBtn).toBeEnabled();
    await confirmStartBtn.click();

    await page.waitForURL('**/i/patient-journey/run');
    await expect(
      page.getByRole('heading', { name: 'Boleh saya tahu nama Bapak atau Ibu?' }),
    ).toBeVisible();

    // Test "Ganti jawaban" re-records before advancing
    await answerQuestionVoice(page, 'Salah nama', 'change');
    await expect(page.getByRole('button', { name: 'Sudahi Jawaban' })).toBeVisible();
    await page.waitForTimeout(650);
    await page.getByRole('button', { name: 'Sudahi Jawaban' }).click();
    await page.getByRole('button', { name: 'Ya, sudah benar' }).click();

    // Advance P2 -> test back navigation & return -> P3 -> P4 -> P5
    await expect(
      page.getByRole('heading', {
        name: 'Apa pekerjaan atau kegiatan sehari-hari Bapak/Ibu saat ini?',
      }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Pertanyaan sebelumnya' }).click();
    await expect(
      page.getByRole('heading', { name: 'Boleh saya tahu nama Bapak atau Ibu?' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Daftar Pertanyaan' }).click();
    await page.getByRole('button', { name: 'Kembali ke pertanyaan terakhir' }).click();
    await expect(
      page.getByRole('heading', {
        name: 'Apa pekerjaan atau kegiatan sehari-hari Bapak/Ibu saat ini?',
      }),
    ).toBeVisible();

    await answerQuestionVoice(page, 'Saya guru SD');

    await expect(
      page.getByRole('heading', { name: 'Menurut Bapak/Ibu, website itu seperti apa?' }),
    ).toBeVisible();

    // Test offline resilience: answer P3 & P4 offline, then reconnect
    await context.setOffline(true);
    await answerQuestionVoice(page, 'Halaman informasi di internet');
    await expect(
      page.getByRole('heading', {
        name: 'Apakah Bapak/Ibu setuju bahwa setiap klinik perlu memiliki website, dan mengapa?',
      }),
    ).toBeVisible();
    await answerQuestionVoice(page, 'Setuju sekali karena memudahkan informasi');
    await context.setOffline(false);

    // Wait for outbox flush on reconnect, then test binary Decision question P5 via direct Drawer tap
    await expect(
      page.getByRole('heading', {
        name: 'Apakah Bapak/Ibu pernah mencari informasi tentang klinik lewat internet sebelum berobat?',
      }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Pilih jawaban' }).click();
    await expect(page.getByText('Pilih jawaban Anda')).toBeVisible();
    await page.getByRole('button', { name: 'Belum pernah' }).click();

    // Negative branch leads to P7
    await expect(
      page.getByRole('heading', {
        name: 'Bagaimana cara Bapak/Ibu selama ini mencari informasi jadwal dan lokasi klinik?',
      }),
    ).toBeVisible();

    // Wait for all queued answers to flush to Supabase, then reload mid-interview to verify resume at P7
    await expect(page.getByText(/Menyimpan jawaban Anda/)).toBeHidden({ timeout: 30_000 });
    await page.reload();
    await expect(
      page.getByRole('heading', {
        name: 'Bagaimana cara Bapak/Ibu selama ini mencari informasi jadwal dan lokasi klinik?',
      }),
    ).toBeVisible();
    // Going back to landing page mid-interview shows single-focus resume state
    await page.goto(SAMPLE_INTERVIEW_URL, { waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: 'Lanjutkan Wawancara' })).toBeVisible();
  });

  test('non-admin user cannot reach admin data or routes', async ({ page }) => {
    const res = await page.request.get('/api/admin/export?format=json');
    expect([401, 403]).toContain(res.status());

    const archiveRes = await page.request.get('/api/admin/archive/overview');
    expect([401, 403]).toContain(archiveRes.status());

    await page.goto('/admin');
    await page.waitForURL('**/admin/login');
    await expect(page.getByText('Masuk Admin')).toBeVisible();
    const loginOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(loginOverflow).toBe(false);

    await page.goto('/');
    await expect(page.getByText('Platform Wawancara Suara')).toBeVisible();
    await expect(page.getByText(/Gunakan tautan khusus wawancara/)).toBeVisible();
    await expect(page.getByText('Masuk ke Panel Pengelola')).toBeHidden();
    await expect(page.getByText('Pengalaman Pasien & Website Klinik')).toBeHidden();
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(homeOverflow).toBe(false);

    for (const protectedPath of [
      '/admin/interviews/new',
      '/admin/sessions',
      '/admin/webhooks',
      '/admin/archive',
    ]) {
      await page.goto(protectedPath);
      await page.waitForURL('**/admin/login');
    }
  });
});
