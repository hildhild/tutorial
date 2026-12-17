import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const message = typeof body === 'string' ? body : (body as { message: string | string[] }).message;
      res.status(exception.getStatus()).json({ error: [message].flat().join('\n') });
      return;
    }

    this.logger.error(exception);
    res.status(500).json({ error: 'Lỗi máy chủ' });
  }
}
