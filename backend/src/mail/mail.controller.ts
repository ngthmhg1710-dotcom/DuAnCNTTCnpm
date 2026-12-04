import { Body, Controller, Get, Headers, HttpCode, NotFoundException, Post, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma.service';
import { MailService } from './mail.service';

// Cổng cho Google Apps Script của người dùng: script gọi vào đây (kèm header x-mail-secret) để lấy thư chờ gửi và báo kết quả.
// Không đăng nhập; chỉ hợp lệ khi biết APPS_SCRIPT_SECRET. Chưa đặt biến này thì cổng coi như không tồn tại.
@Controller('mail')
export class MailController {
  constructor(private prisma: PrismaService, private mail: MailService) {}

  private check(secret?: string) {
    const expected = process.env.APPS_SCRIPT_SECRET;
    if (!expected) throw new NotFoundException();
    const a = Buffer.from(secret ?? '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException('Sai khóa.');
  }

  @Get('outbox')
  async pending(@Headers('x-mail-secret') secret?: string) {
    this.check(secret);
    const rows = await this.prisma.mailOutbox.findMany({ where: { status: 'PENDING' }, orderBy: { id: 'asc' }, take: 20, select: { id: true, to: true, subject: true, body: true } });
    return rows.map((r) => ({ ...r, html: this.mail.toHtml(r.body) }));
  }

  @Post('outbox/ack') @HttpCode(200)
  async ack(@Headers('x-mail-secret') secret: string | undefined, @Body() b: { results?: { id: number; ok: boolean; error?: string }[] }) {
    this.check(secret);
    const results = Array.isArray(b?.results) ? b.results.slice(0, 50) : [];
    for (const r of results) {
      if (!Number.isInteger(r?.id)) continue;
      await this.prisma.mailOutbox.updateMany({
        where: { id: r.id, status: 'PENDING' },
        data: r.ok ? { status: 'SENT', sentAt: new Date() } : { status: 'FAILED', error: String(r.error ?? '').slice(0, 300) },
      });
    }
    return { success: true };
  }
}
