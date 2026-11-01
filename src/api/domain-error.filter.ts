import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';

/** Phần tối thiểu của Express Response mà filter cần (tránh phụ thuộc @types/express). */
interface JsonResponse {
  status(code: number): { json(body: unknown): void };
}
import { EmailTakenError } from '../data/user.store';
import { BudgetValidationError } from '../logic/budget.service';
import { MonthKeyError } from '../logic/month.util';
import { MoneyOverflowError } from '../logic/money.util';
import { UserNotFoundError, UserValidationError } from '../logic/user.service';

/** Bảng ánh xạ lỗi nghiệp vụ -> mã HTTP. Lớp logic không cần biết gì về HTTP. */
const STATUS_BY_ERROR: [new (...args: never[]) => Error, HttpStatus][] = [
  [BudgetValidationError, HttpStatus.BAD_REQUEST],
  [UserValidationError, HttpStatus.BAD_REQUEST],
  [MonthKeyError, HttpStatus.BAD_REQUEST],
  [UserNotFoundError, HttpStatus.NOT_FOUND],
  [EmailTakenError, HttpStatus.CONFLICT],
  [MoneyOverflowError, HttpStatus.UNPROCESSABLE_ENTITY],
];

@Catch(...STATUS_BY_ERROR.map(([type]) => type))
export class DomainErrorFilter implements ExceptionFilter {
  catch(error: Error, host: ArgumentsHost): void {
    const status = STATUS_BY_ERROR.find(([type]) => error instanceof type)?.[1] ?? HttpStatus.INTERNAL_SERVER_ERROR;
    host.switchToHttp().getResponse<JsonResponse>().status(status).json({
      statusCode: status,
      error: error.constructor.name,
      message: error.message,
    });
  }
}
