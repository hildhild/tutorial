import { ArgumentMetadata, HttpException, NotFoundException, StandardSchemaValidationPipe } from '@nestjs/common';

const STATUS: Partial<Record<ArgumentMetadata['type'], number>> = { body: 422, query: 400 };

export class ValidationPipe extends StandardSchemaValidationPipe {
  async transform<T>(value: T, metadata: ArgumentMetadata): Promise<T> {
    try {
      return await super.transform(value, metadata);
    } catch (err) {
      if (!(err instanceof HttpException)) throw err;
      if (metadata.type === 'param') throw new NotFoundException('Không tìm thấy khoản chi');
      throw new HttpException(err.getResponse(), STATUS[metadata.type] ?? 400);
    }
  }
}
